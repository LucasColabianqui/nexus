import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, LineCurve3, MathUtils, TorusGeometry, Vector3, type Group, type Mesh, type PointsMaterial } from 'three'
import { alvoDoOlhar, reacoesPedidas } from './olhar'

/**
 * O Nó em 3D: o personagem do Jogador (o mesmo desenho do ONo: o traço da marca, o anel, o centro cobre com o rosto),
 * agora com volume e personalidade. Segue as skills de React Three Fiber: tudo por quadro em refs e useFrame (nada de
 * estado React por quadro), molas que voltam ao repouso, geometria refeita só quando muda.
 *
 * Personalidade (docs/MOVIMENTO.md):
 * - segue o ponteiro com uma mola (um leve balanço, não um robô); olha para o que a interface aponta (olhar.ts);
 * - com o ponteiro em cima, fica curioso (cresce um pouco, olhos abertos); um toque faz ele pular, girar e sorrir;
 * - parado, ele olha em volta e, de vez em quando, dá um pulinho; pisca sozinho;
 * - ganhou XP (o total subiu): pula de alegria e solta faíscas cobre; subiu de nível: o arco enche, estoura e recomeça;
 * - faíscas pequenas sobem devagar em volta (a experiência), mais visíveis com mais XP no nível;
 * - evolui com o nível: um anel de órbita a partir do 3, outro a partir do 6, e o centro brilha mais.
 * Com "reduzir movimento", fica parado no desenho final (sem loop). As cores vêm do tema e acompanham a troca.
 */

interface Props {
  /** Fração do XP no nível (0 a 1). */
  progresso: number
  nivel: number
  /** XP total: quando sobe, o Nó comemora. */
  xpTotal?: number
  tamanho: number
}

interface Cores {
  tinta: string
  cobre: string
  trilho: string
}

function lerCores(): Cores {
  const css = getComputedStyle(document.documentElement)
  const v = (nome: string, padrao: string) => css.getPropertyValue(nome).trim() || padrao
  return { tinta: v('--texto-1', '#1f1d1a'), cobre: v('--marca-acento', '#b4531f'), trilho: v('--borda-forte', '#b9b2a6') }
}

/** As cores do tema de agora; muda junto quando o tema troca (atributo data-theme ou o tema do sistema). */
function useCores(): Cores {
  const [cores, setCores] = useState(lerCores)
  useEffect(() => {
    const atualizar = () => setCores(lerCores())
    const vigia = new MutationObserver(atualizar)
    vigia.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] })
    const sistema = window.matchMedia('(prefers-color-scheme: dark)')
    sistema.addEventListener('change', atualizar)
    return () => {
      vigia.disconnect()
      sistema.removeEventListener('change', atualizar)
    }
  }, [])
  return cores
}

export function useMovimentoReduzido(): boolean {
  const [reduzido, setReduzido] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mudar = () => setReduzido(m.matches)
    m.addEventListener('change', mudar)
    return () => m.removeEventListener('change', mudar)
  }, [])
  return reduzido
}

/** Mola de um eixo (posição e velocidade): passa um pouco do alvo e assenta, como algo vivo. */
interface Mola {
  x: number
  v: number
}
function molar(m: Mola, alvo: number, dt: number, rigidez = 38, atrito = 9) {
  m.v += (alvo - m.x) * rigidez * dt
  m.v *= Math.exp(-atrito * dt)
  m.x += m.v * dt
}

const QUANTAS_FAISCAS = 16
const QUANTAS_DO_ESTOURO = 22

/** Faíscas que sobem devagar em volta do Nó (a experiência). */
function Faiscas({ cor, intensidade }: { cor: string; intensidade: number }) {
  const geo = useMemo(() => {
    const g = new BufferGeometry()
    const p = new Float32Array(QUANTAS_FAISCAS * 3)
    for (let i = 0; i < QUANTAS_FAISCAS; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 1.1 + Math.random() * 0.8
      p.set([Math.cos(a) * r, -1.6 + Math.random() * 3.2, Math.sin(a) * r * 0.5], i * 3)
    }
    g.setAttribute('position', new BufferAttribute(p, 3))
    return g
  }, [])
  const material = useRef<PointsMaterial>(null)
  useEffect(() => () => geo.dispose(), [geo])
  useFrame((estado, dt) => {
    const pos = geo.getAttribute('position') as BufferAttribute
    const arr = pos.array as Float32Array
    for (let i = 0; i < QUANTAS_FAISCAS; i++) {
      arr[i * 3 + 1] += dt * (0.18 + (i % 4) * 0.05)
      arr[i * 3] += Math.sin(estado.clock.elapsedTime * 0.8 + i) * dt * 0.05
      if (arr[i * 3 + 1] > 1.8) arr[i * 3 + 1] = -1.7
    }
    pos.needsUpdate = true
    if (material.current) material.current.opacity = 0.25 + 0.5 * intensidade
  })
  return (
    <points geometry={geo}>
      <pointsMaterial ref={material} color={cor} size={0.055} sizeAttenuation transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} />
    </points>
  )
}

/** O estouro de faíscas da comemoração: sai do centro, abre e some. `disparo` muda a cada comemoração. */
function Estouro({ cor, disparo, forca }: { cor: string; disparo: number; forca: number }) {
  const geo = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(QUANTAS_DO_ESTOURO * 3), 3))
    return g
  }, [])
  const vel = useRef(new Float32Array(QUANTAS_DO_ESTOURO * 3))
  const vida = useRef(0)
  const material = useRef<PointsMaterial>(null)
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => {
    if (!disparo) return
    const pos = geo.getAttribute('position') as BufferAttribute
    const arr = pos.array as Float32Array
    for (let i = 0; i < QUANTAS_DO_ESTOURO; i++) {
      const a = (i / QUANTAS_DO_ESTOURO) * Math.PI * 2 + Math.random() * 0.3
      const s = (1.6 + Math.random() * 1.4) * forca
      arr.set([0, 0, 0.3], i * 3)
      vel.current.set([Math.cos(a) * s, Math.sin(a) * s, (Math.random() - 0.5) * 0.6], i * 3)
    }
    pos.needsUpdate = true
    vida.current = 1
  }, [disparo, forca, geo])
  useFrame((_, dt) => {
    if (vida.current <= 0) return
    vida.current = Math.max(0, vida.current - dt * 1.1)
    const pos = geo.getAttribute('position') as BufferAttribute
    const arr = pos.array as Float32Array
    for (let i = 0; i < arr.length; i++) {
      arr[i] += vel.current[i] * dt
      vel.current[i] *= Math.exp(-2.6 * dt)
    }
    pos.needsUpdate = true
    if (material.current) material.current.opacity = vida.current
  })
  return (
    <points geometry={geo}>
      <pointsMaterial ref={material} color={cor} size={0.08} sizeAttenuation transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
    </points>
  )
}

const ponteiro = new Vector3()
/** Para onde olhar neste quadro, antes de suavizar. */
const alvoBruto = new Vector3()

function Cena({ progresso, nivel, xpTotal, cores, parado }: Omit<Props, 'tamanho'> & { cores: Cores; parado: boolean }) {
  const gl = useThree((s) => s.gl)
  const relogio = useThree((s) => s.clock)
  const corpo = useRef<Group>(null)
  const olhos = useRef<Group>(null)
  const olhoE = useRef<Mesh>(null)
  const olhoD = useRef<Mesh>(null)
  const centro = useRef<Mesh>(null)
  const arco = useRef<Mesh>(null)
  const contas = useRef<Group>(null)
  const orbita1 = useRef<Mesh>(null)
  const orbita2 = useRef<Mesh>(null)

  // Estado por quadro (refs, nunca estado React).
  const arcoAgora = useRef(parado ? progresso : 0)
  const passoDoArco = useRef(-1)
  const giroX = useRef<Mola>({ x: 0, v: 0 })
  const giroY = useRef<Mola>({ x: 0, v: 0 })
  const escala = useRef<Mola>({ x: 1, v: 0 })
  const pulo = useRef(0)
  const voltas = useRef(0)
  const feliz = useRef(0)
  const curioso = useRef(false)
  /** Quando o ponteiro saiu do Nó: a curiosidade só acaba depois de um respiro (passar rápido não faz ele pulsar). */
  const saiuEm = useRef<number | null>(null)
  /** O último ponto real para onde olhar (o ponteiro ou o que a interface apontou): fica valendo até mudar. */
  const ultimoAlvo = useRef(new Vector3())
  /** O olhar suavizado: vira de um ponto a outro sem saltos, por mais que o alvo pule. */
  const olhar = useRef(new Vector3())
  const proximaPiscada = useRef(2)
  const ultimoMovimento = useRef(0)
  const ultimoPonteiro = useRef({ x: 0, y: 0 })
  const proximoPulinho = useRef(9)
  const enchendo = useRef(0)
  const reacoes = useRef(reacoesPedidas())
  const [disparo, setDisparo] = useState(0)
  const [forca, setForca] = useState(1)

  // Comemorações vindas dos dados: XP que subiu (pulo e faíscas) e nível que subiu (o arco enche e estoura).
  const xpAntes = useRef(xpTotal)
  const nivelAntes = useRef(nivel)
  useEffect(() => {
    const subiuNivel = nivel > nivelAntes.current
    const ganhou = xpTotal !== undefined && xpAntes.current !== undefined && xpTotal > xpAntes.current
    nivelAntes.current = nivel
    xpAntes.current = xpTotal
    if (parado) return
    if (subiuNivel) {
      enchendo.current = 1.4
      voltas.current += Math.PI * 2
      pulo.current = 0.9
      feliz.current = 2
      setForca(1.6)
      setDisparo((d) => d + 1)
    } else if (ganhou) {
      pulo.current = 0.55
      feliz.current = 1.2
      setForca(0.8)
      setDisparo((d) => d + 1)
    }
  }, [xpTotal, nivel, parado])

  // O traço diagonal da marca em dois pedaços, só fora do anel (como no ONo e no logo).
  const tracos = useMemo(
    () => [new LineCurve3(new Vector3(-1.75, -1.75, 0), new Vector3(-0.78, -0.78, 0)), new LineCurve3(new Vector3(0.78, 0.78, 0), new Vector3(1.75, 1.75, 0))],
    [],
  )
  const quantasContas = Math.max(1, Math.min(8, nivel))
  const brilho = 0.12 + 0.02 * Math.min(nivel, 15)

  useFrame((estado, dtBruto) => {
    const dt = Math.min(dtBruto, 0.05)
    const t = estado.clock.elapsedTime

    // O arco do XP: enche até o valor; ao subir de nível, enche até o fim, estoura e volta ao novo valor.
    if (enchendo.current > 0) enchendo.current = Math.max(0, enchendo.current - dt)
    const alvoArco = enchendo.current > 0.5 ? 1 : progresso
    arcoAgora.current = parado ? progresso : MathUtils.damp(arcoAgora.current, alvoArco, enchendo.current > 0.5 ? 6 : 3, dt)
    const passo = Math.round(arcoAgora.current * 200)
    if (arco.current && passo !== passoDoArco.current) {
      passoDoArco.current = passo
      const antiga = arco.current.geometry
      arco.current.geometry = new TorusGeometry(1.28, 0.045, 10, Math.max(4, Math.round(passo * 0.8)), Math.max(0.0001, (passo / 200) * Math.PI * 2))
      antiga.dispose()
    }
    if (parado || !corpo.current) return

    // Saiu do Nó há mais de 0,25 s: deixa de ficar curioso.
    if (saiuEm.current !== null && t - saiuEm.current > 0.25) {
      curioso.current = false
      saiuEm.current = null
    }

    // Para onde olhar: o que a interface aponta, senão o ponteiro; parado há 3 s, olha em volta sozinho.
    // Sem nada novo, continua olhando para o último ponto (antes, ao sair de uma missão, ele saltava para o "olhar em
    // volta" e voltava no item seguinte: o Nó virava de um lado a outro e parecia piscar ao mexer o mouse).
    const p = estado.pointer
    if (Math.abs(p.x - ultimoPonteiro.current.x) > 0.001 || Math.abs(p.y - ultimoPonteiro.current.y) > 0.001) {
      ultimoMovimento.current = t
      ultimoPonteiro.current = { x: p.x, y: p.y }
      ultimoAlvo.current.set(MathUtils.clamp(p.x, -1.5, 1.5), MathUtils.clamp(p.y, -1.5, 1.5), 0)
    }
    const alvoUi = alvoDoOlhar()
    if (alvoUi) {
      const r = gl.domElement.getBoundingClientRect()
      ultimoMovimento.current = t
      ultimoAlvo.current.set(MathUtils.clamp(((alvoUi.x - r.left) / r.width) * 2 - 1, -2.5, 2.5) * 0.6, MathUtils.clamp(-(((alvoUi.y - r.top) / r.height) * 2 - 1), -2.5, 2.5) * 0.6, 0)
    }
    if (t - ultimoMovimento.current > 3) alvoBruto.set(Math.sin(t * 0.45) * 0.7, Math.cos(t * 0.31) * 0.35, 0)
    else alvoBruto.copy(ultimoAlvo.current)
    // O olhar anda até o alvo com amortecimento: troca de alvo vira uma virada suave, nunca um salto.
    olhar.current.set(MathUtils.damp(olhar.current.x, alvoBruto.x, 5, dt), MathUtils.damp(olhar.current.y, alvoBruto.y, 5, dt), 0)
    ponteiro.copy(olhar.current)

    // Pulinho de vez em quando, quando ninguém mexe nele.
    proximoPulinho.current -= dt
    if (proximoPulinho.current < 0) {
      proximoPulinho.current = 8 + Math.random() * 8
      if (t - ultimoMovimento.current > 3) pulo.current = Math.max(pulo.current, 0.25)
    }
    // Alegria pedida pela interface (ex.: o ponteiro passou por uma missão feita).
    if (reacoesPedidas() !== reacoes.current) {
      reacoes.current = reacoesPedidas()
      feliz.current = Math.max(feliz.current, 0.8)
      pulo.current = Math.max(pulo.current, 0.2)
    }

    molar(giroX.current, -ponteiro.y * 0.4, dt)
    molar(giroY.current, ponteiro.x * 0.5, dt)
    molar(escala.current, curioso.current ? 1.07 : 1, dt, 120, 18)
    voltas.current = MathUtils.damp(voltas.current, 0, 3.2, dt)
    corpo.current.rotation.x = giroX.current.x
    corpo.current.rotation.y = giroY.current.x + voltas.current
    corpo.current.position.y = Math.sin(t * 1.2) * 0.07 + Math.sin(Math.min(1, pulo.current) * Math.PI) * 0.45
    corpo.current.scale.setScalar(escala.current.x)
    pulo.current = Math.max(0, pulo.current - dt * 1.6)

    if (centro.current) centro.current.scale.setScalar(1 + Math.sin(t * 2.4) * 0.035)

    // Olhos: seguem o alvo; piscam; curiosos ficam maiores; felizes viram meia-lua (achatam).
    if (olhos.current) {
      olhos.current.position.x = MathUtils.damp(olhos.current.position.x, ponteiro.x * 0.09, 8, dt)
      olhos.current.position.y = MathUtils.damp(olhos.current.position.y, ponteiro.y * 0.07, 8, dt)
    }
    proximaPiscada.current -= dt
    const piscando = proximaPiscada.current < 0 && proximaPiscada.current > -0.14
    if (proximaPiscada.current < -0.14) proximaPiscada.current = 2.2 + Math.random() * 3.5
    feliz.current = Math.max(0, feliz.current - dt)
    const alvoY = piscando ? 0.1 : feliz.current > 0 ? 0.35 : curioso.current ? 1.25 : 1
    const alvoX = curioso.current && !feliz.current ? 1.2 : 1
    for (const o of [olhoE.current, olhoD.current]) {
      if (!o) continue
      o.scale.y = MathUtils.damp(o.scale.y, alvoY, 25, dt)
      o.scale.x = MathUtils.damp(o.scale.x, alvoX, 12, dt)
    }

    if (contas.current) contas.current.rotation.z += dt * 0.35
    if (orbita1.current) {
      orbita1.current.rotation.x = 1.1 + Math.sin(t * 0.3) * 0.1
      orbita1.current.rotation.y += dt * 0.25
    }
    if (orbita2.current) {
      orbita2.current.rotation.y = 1.2
      orbita2.current.rotation.x += dt * 0.2
    }
  })

  const tocar = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation()
    if (parado) return
    pulo.current = 0.75
    voltas.current += Math.PI * 2
    feliz.current = 1.4
    setForca(0.7)
    setDisparo((d) => d + 1)
  }

  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight position={[2.5, 3, 4]} intensity={2.2} />
      <directionalLight position={[-3, -1, 2]} intensity={0.6} />

      <group ref={corpo}>
        {/*
         * A área de toque: um disco invisível do tamanho do Nó inteiro. Com o hover nos próprios traços, o ponteiro
         * "saía" a cada vão entre o anel, o centro e o traço, e o Nó crescia e encolhia sem parar.
         */}
        <mesh
          position={[0, 0, 0.5]}
          onClick={tocar}
          onPointerOver={(ev) => {
            ev.stopPropagation()
            curioso.current = true
            saiuEm.current = null
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={(ev) => {
            ev.stopPropagation()
            saiuEm.current = relogio.elapsedTime
            document.body.style.cursor = ''
          }}
        >
          <circleGeometry args={[1.45, 48]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        {/* O traço da marca, dos dois lados do anel. */}
        {tracos.map((c, i) => (
          <mesh key={i}>
            <tubeGeometry args={[c, 8, 0.05, 10, false]} />
            <meshStandardMaterial color={cores.tinta} roughness={0.6} />
          </mesh>
        ))}
        {/* O anel (o contorno do nó). */}
        <mesh>
          <torusGeometry args={[0.95, 0.055, 20, 96]} />
          <meshStandardMaterial color={cores.tinta} roughness={0.45} metalness={0.1} />
        </mesh>
        {/* O centro cobre, que respira; brilha mais com o nível. */}
        <mesh ref={centro}>
          <sphereGeometry args={[0.46, 40, 28]} />
          <meshStandardMaterial color={cores.cobre} roughness={0.32} metalness={0.35} emissive={new Color(cores.cobre)} emissiveIntensity={brilho} />
        </mesh>
        {/* O rosto: dois olhos no centro cobre. */}
        <group ref={olhos}>
          <mesh ref={olhoE} position={[-0.15, 0.1, 0.43]}>
            <sphereGeometry args={[0.065, 16, 12]} />
            <meshStandardMaterial color={cores.tinta} roughness={0.25} />
          </mesh>
          <mesh ref={olhoD} position={[0.15, 0.1, 0.43]}>
            <sphereGeometry args={[0.065, 16, 12]} />
            <meshStandardMaterial color={cores.tinta} roughness={0.25} />
          </mesh>
        </group>
        {/* Anéis de órbita que chegam com o nível (3 e 6). */}
        {nivel >= 3 && (
          <mesh ref={orbita1}>
            <torusGeometry args={[0.72, 0.012, 6, 96]} />
            <meshStandardMaterial color={cores.cobre} roughness={0.4} metalness={0.4} transparent opacity={0.8} />
          </mesh>
        )}
        {nivel >= 6 && (
          <mesh ref={orbita2}>
            <torusGeometry args={[0.78, 0.01, 6, 96]} />
            <meshStandardMaterial color={cores.tinta} roughness={0.5} transparent opacity={0.55} />
          </mesh>
        )}
      </group>

      {/* O XP do nível: o trilho apagado e o arco cobre por cima, que enche no sentido do relógio. */}
      <mesh>
        <torusGeometry args={[1.28, 0.022, 8, 160]} />
        <meshBasicMaterial color={cores.trilho} transparent opacity={0.55} />
      </mesh>
      <mesh ref={arco} rotation={[0, 0, Math.PI / 2]} scale={[-1, 1, 1]}>
        <torusGeometry args={[1.28, 0.045, 10, 4, 0.0001]} />
        <meshStandardMaterial color={cores.cobre} roughness={0.35} metalness={0.3} emissive={new Color(cores.cobre)} emissiveIntensity={0.25} />
      </mesh>

      {/* Uma conta por nível, em órbita; a última é cobre. */}
      <group ref={contas}>
        {Array.from({ length: quantasContas }, (_, i) => {
          const a = (i / quantasContas) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0.05]}>
              <sphereGeometry args={[0.055, 12, 10]} />
              <meshStandardMaterial color={i === quantasContas - 1 ? cores.cobre : cores.tinta} roughness={0.4} />
            </mesh>
          )
        })}
      </group>

      {!parado && <Faiscas cor={cores.cobre} intensidade={progresso} />}
      <Estouro cor={cores.cobre} disparo={disparo} forca={forca} />
    </>
  )
}

/** O Nó em 3D. Decorativo: o nível e o XP estão escritos ao lado (aria-hidden). */
export default function No3D({ progresso, nivel, xpTotal, tamanho }: Props) {
  const cores = useCores()
  const parado = useMovimentoReduzido()
  return (
    <div className="no-3d" style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 5.6], fov: 42 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        frameloop={parado ? 'demand' : 'always'}
        style={{ background: 'transparent' }}
      >
        <Cena progresso={Math.max(0, Math.min(1, progresso))} nivel={nivel} xpTotal={xpTotal} cores={cores} parado={parado} />
      </Canvas>
    </div>
  )
}
