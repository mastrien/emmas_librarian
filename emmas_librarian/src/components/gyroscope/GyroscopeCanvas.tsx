/* eslint-disable react/no-unknown-property -- react-three-fiber elements (mesh, group, color) take three.js props, not DOM ones. */
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createBandGeometry } from './bandGeometry';
import { ringSpeedTargets, type GyroAiState, type RingSpeeds } from './ringSpeeds';

export type { GyroAiState };

/* ------------------------------------------------------------------ */
/*  Parâmetros ajustáveis (Modo Flat / Clean)                          */
/* ------------------------------------------------------------------ */

/** Espessura da parede da "muralha" (raio externo − raio interno). */
const RING_WALL = 0.038;
/** Altura da "muralha" (largura da cinta dos anéis). */
const RING_HEIGHT = 0.52;
/** Segmentos ao redor do círculo. */
const RING_SEGMENTS = 192;

/**
 * Coloração da silhueta em cinza escuro sólido (100% opaco, sem textura).
 */
const SILHOUETTE_PALETTES = {
  dark: {
    color: '#4e5361', // cinza escuro calibrado para destacar com elegância no fundo escuro
  },
  light: {
    color: '#363942', // cinza escuro sólido no fundo claro
  },
};

/**
 * Configuração de cada anel (diferença de raio reduzida de 0.35 para 0.28).
 * - radius:   raio do anel
 * - tilt:     rotação inicial (rad) em X/Y/Z, para não começarem alinhados
 * - spin:     velocidade de rotação (rad/s) em X/Y/Z — sinais diferentes = direções diferentes
 */
const RINGS: { radius: number; tilt: [number, number, number]; spin: [number, number, number] }[] = [
  { radius: 1.1, tilt: [0.4, 0.0, 0.0], spin: [0.35, 0.12, 0.0] },
  { radius: 1.38, tilt: [0.0, 0.9, 0.3], spin: [-0.15, -0.3, 0.05] },
  { radius: 1.66, tilt: [1.2, 0.3, 0.0], spin: [0.1, 0.22, -0.08] },
];

const FLOAT_AMPLITUDE = 0.15; // quanto sobe/desce
const FLOAT_SPEED = 0.8; // velocidade da flutuação

/** As duas cores de um anel: a da face externa e das bordas, e a do interior da faixa (a do fundo onde ele está). */
export type RingColors = { ring: string; inner: string };

/** Estado de animação compartilhado, suavizado a cada frame em direção às metas. */
type AnimState = {
  ringSpeeds: RingSpeeds; // [interno, meio, exterior]
};
type AnimRef = React.RefObject<AnimState>;

function Ring({
  index,
  radius,
  tilt,
  spin,
  anim,
  colors,
}: (typeof RINGS)[number] & {
  index: number;
  anim: AnimRef;
  colors: RingColors;
}) {
  const ref = useRef<THREE.Mesh>(null!);
  const geometry = useMemo(() => createBandGeometry(radius, RING_WALL, RING_HEIGHT, RING_SEGMENTS), [radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Dois materiais planos e 100% sólidos (zero transparência): a cor do anel (face externa, bordas e orlas da face
  // interna) e a cor do fundo, que preenche o interior da faixa. A ordem é a dos índices RING_MATERIAL / INNER_MATERIAL.
  const materials = useMemo(
    () => [
      new THREE.MeshBasicMaterial({ color: colors.ring, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: colors.inner, side: THREE.DoubleSide }),
    ],
    [colors.ring, colors.inner],
  );
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  useFrame((_, dt) => {
    const s = dt * anim.current.ringSpeeds[index];
    ref.current.rotation.x += spin[0] * s;
    ref.current.rotation.y += spin[1] * s;
    ref.current.rotation.z += spin[2] * s;
  });
  return <mesh ref={ref} rotation={tilt} geometry={geometry} material={materials} />;
}

// Aproxima cada anel da velocidade que ele procura, sem saltos.
function easeRingSpeeds(speeds: RingSpeeds, targets: RingSpeeds, dt: number): void {
  const k = 1 - Math.exp(-dt * 4.5);
  targets.forEach((target, i) => (speeds[i] += (target - speeds[i]) * k));
}

function Gyroscope({ colors, state = 'idle', speed = 1 }: { colors: RingColors; state?: GyroAiState; speed?: number }) {
  const group = useRef<THREE.Group>(null!);
  const anim = useRef<AnimState>({ ringSpeeds: [1, 1, 1] });

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    easeRingSpeeds(anim.current.ringSpeeds, ringSpeedTargets(t, state, speed), dt);
    group.current.position.y = Math.sin(t * FLOAT_SPEED) * FLOAT_AMPLITUDE;
  });

  return (
    <group ref={group}>
      {RINGS.map((r, i) => (
        <Ring key={i} index={i} {...r} anim={anim} colors={colors} />
      ))}
    </group>
  );
}

export type GyroscopeCanvasProps = {
  /** Cor de fundo (opcional). Se omitido ou 'transparent', o fundo fica transparente. */
  background?: string;
  /** Tema ativo ('dark' | 'light'): escolhe a cor do anel quando `ringColor` não é dada. */
  theme?: 'dark' | 'light';
  /** Cor da face externa e das bordas (inclusive as orlas finas da face interna). */
  ringColor?: string;
  /** Cor do interior da faixa: a do fundo onde o anel está, para a face interna sumir nele. Sem ela, é a do anel. */
  innerColor?: string;
  /** Estado da IA que orquestra a aceleração independente dos anéis. */
  state?: GyroAiState;
  /** Multiplicador base geral de rotação (1 = normal). */
  speed?: number;
  /** Opacidade geral do elemento na camada de composição (ex: 0.45 para efeito suave sem sobreposição interna). */
  opacity?: number;
  className?: string;
  style?: React.CSSProperties;
};

/** Componente pronto para ser colocado em qualquer app React. Ocupa 100% do container pai. */
export function GyroscopeCanvas({
  background,
  theme = 'dark',
  ringColor,
  innerColor,
  state = 'idle',
  speed = 1,
  opacity,
  className,
  style,
}: GyroscopeCanvasProps) {
  const isTransparent = !background || background === 'transparent';
  const ring = ringColor ?? (SILHOUETTE_PALETTES[theme] || SILHOUETTE_PALETTES.dark).color;
  const colors = { ring, inner: innerColor ?? ring };

  return (
    <Canvas
      className={className}
      style={{ pointerEvents: 'none', opacity, ...style }} // a cena ignora o mouse
      // flat: sem tone mapping, para as cores saírem exatamente as dadas (o padrão escurecia o branco para cinza).
      flat
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5.5], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
    >
      {!isTransparent && <color attach="background" args={[background]} />}
      <Gyroscope colors={colors} state={state} speed={speed} />
    </Canvas>
  );
}
