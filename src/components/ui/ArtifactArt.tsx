import type { ReactElement } from 'react';
import { A, type ArtifactId } from '../../game/artifacts';

const ink = 'var(--craft-ink)', shadow = 'var(--craft-shadow)', metal = 'var(--craft-metal)';
const plate = 'var(--craft-plate)', hot = 'var(--accent)', signal = 'var(--success)';

// Each object uses the same cabinet projection and upper-left light as the
// workshop. The inventory, chart and inspection view share these drawings.
function Block({ x, y, w = 16, h = 20, face = metal }: {
  x: number; y: number; w?: number; h?: number; face?: string;
}) {
  const d = w * .45;
  return <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0l${w} ${-d} ${w} ${d} -${w} ${d}Z`} fill={plate} />
    <path d={`M0 0l${w} ${d}v${h}l${-w} ${-d}Z`} fill={face} />
    <path d={`M${w} ${d}l${w} ${-d}v${h}l${-w} ${d}Z`} fill={shadow} />
  </g>;
}

function Bearing({ x = 60, y = 60, r = 36, color = hot }: { x?: number; y?: number; r?: number; color?: string }) {
  return <g transform={`translate(${x} ${y}) scale(${r / 36})`}>
    <circle cy="4" r="36" fill={shadow} />
    <circle r="36" fill={metal} />
    <path d="M-34-1A34 34 0 0 1 24-24" stroke={plate} strokeWidth="3" />
    <circle r="28" fill={ink} />
    <circle r="30" stroke={color} strokeWidth="6" strokeDasharray="19 4.56" />
    <circle r="22" fill={shadow} stroke={metal} strokeWidth="1.5" />
  </g>;
}

function Lens({ x = 60, y = 60, r = 15, color = hot }: { x?: number; y?: number; r?: number; color?: string }) {
  return <g transform={`translate(${x} ${y}) scale(${r / 16})`}>
    <circle r="16" fill={color} />
    <path d="M-10 12Q14 15 11-11A16 16 0 0 1-10 12" fill={ink} opacity=".4" stroke="none" />
    <path d="M-10-3Q-9-9-3-10" stroke={plate} strokeWidth="3" />
  </g>;
}

function Book({ cover }: { cover: string }) {
  return <>
    <path d="M10 33 39 22 60 35 84 22 110 30V91L82 85 60 99 36 86 10 93Z" fill={cover} />
    <path d="M15 26Q37 13 60 30Q83 13 105 26V82Q82 70 60 88Q38 70 15 82Z" fill={plate} />
    <path d="M60 30V88M16 75Q39 64 59 82M61 82Q83 64 104 75" />
  </>;
}

function Starburst({ color }: { color: string }) {
  return <>{Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${30 * i} 60 60)`}
    d={i % 2 ? 'M54 34 60 17 66 34Z' : 'M55 39 60 5 65 39Z'} fill={color} />)}</>;
}

function Tooth({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-17 0-1-9 20 1 14 37-5 64-28 78-11 46Z" fill={plate} />
    <path d="M20 1 2 16-3 44-28 78-5 64 14 37Z" fill={metal} />
    <path d="M-17 0 2 16M-11 46-3 44" />
    <path d="M-20 0-19-12-1-19 22-10 22 2 2 12Z" fill={hot} />
    <path d="M-18-11 2 0 22-10M2 0V12" />
  </g>;
}

const models: Record<ArtifactId, ReactElement> = {
  [A.MARKOVS_BLANKET]: <g>
    <path d="M19 28 60 10 101 28V58Q99 88 60 111Q21 88 19 58Z" fill={shadow} />
    <path d="M19 28 56 12 93 28V56Q91 85 56 105Q21 85 19 56Z" fill={metal} />
    <path d="M27 34 56 21 85 34V56Q83 78 56 95Q29 78 27 56Z" fill={plate} />
    <path d="M56 21V95Q83 78 85 56V34Z" fill={hot} />
    <path d="M27 46 56 60 85 46M33 68 56 79 79 68" /><Bearing x={56} y={53} r={17} /><Lens x={56} y={53} r={8} color={signal} />
  </g>,
  [A.SIERPINSKIS_COMPASS]: <g>
    <path d="M60 15 112 103H8ZM60 42 86 89H34Z" fill={metal} fillRule="evenodd" />
    <path d="M9 99 60 12 111 99H9ZM34 56H86L60 99Z" fill={hot} fillRule="evenodd" />
    <path d="M60 36 49 53H71ZM34 78 24 94H44ZM86 78 76 94H96Z" fill={ink} />
    <Lens y={18} r={10} color={plate} />
  </g>,
  [A.KOLMOGOROVS_BOUNDARY]: <g>
    <Block x={13} y={37} w={20} h={59} /><Block x={67} y={21} w={20} h={59} />
    <path d="M19 44 47 56V92L19 80ZM73 28 101 40V76L73 64Z" fill={ink} />
    {[0, 1, 2, 3].map(i => <path key={i} d={`M35 ${59+i*8}l52-19`} stroke={hot} strokeWidth="4" />)}
  </g>,
  [A.MARTINGALES_DEMON]: <g>
    <path d="M33 48Q8 37 13 11L42 28M87 48Q112 37 107 11L78 28" fill={hot} />
    <path d="M16 44 60 21 104 44 94 82 60 108 26 82Z" fill={metal} />
    <path d="M60 21 104 44 94 82 60 108 67 58Z" fill={shadow} />
    <path d="M22 48 55 60 49 72 29 65ZM98 48 65 60 71 72 91 65Z" fill={hot} />
    <path d="M46 82 60 77 74 82 60 96Z" fill={plate} /><path d="M60 77V96" />
  </g>,
  [A.MUNGERS_REGRET]: <g>
    <Bearing x={39} y={44} r={28} /><Bearing x={80} y={74} r={28} color={plate} />
    <path d="M15 59 57 94M60 25 102 56" strokeWidth="8" /><path d="M15 59 57 94M60 25 102 56" stroke={metal} strokeWidth="3" />
    <path d="M27 44H51M39 32V56M69 74H91" stroke={hot} strokeWidth="5" />
  </g>,
  [A.RECURSIVE_ARTHUR_MERLIN]: <g>
    {[0,1,2].map(i => <g key={i} transform={`translate(60 60) rotate(${i*18}) scale(${1-i*.31})`}>
      <path d="M-38-38H38V38H-38ZM-26-26V26H26V-26Z" fillRule="evenodd" fill={i===1?hot:metal} />
      <path d="M-38 38-26 26M38-38 26-26M-38-38-26-26M38 38 26 26" />
    </g>)}<Lens r={8} color={signal} />
  </g>,
  [A.ZERO_DETERMINANT_LATTICE]: <g>
    <path d="M60 12 102 36V84L60 108 18 84V36ZM18 36 102 84 60 12 18 84 102 36 60 108Z" stroke={metal} strokeWidth="5" />
    {[[60,12],[102,36],[102,84],[60,108],[18,84],[18,36]].map(([a,b])=><Lens key={a+b} x={a} y={b} r={9} color={plate} />)}
    <Lens r={17} />
  </g>,
  [A.TRUE_LEXICON]: <g>
    <Book cover={hot} />
    <path d="M23 34Q37 28 51 38M23 44Q37 38 51 48M23 54Q37 48 45 54" />
    <path d="M83 31 96 46 83 63 70 46Z" fill={hot} /><path d="M83 39V54M76 46H90" />
    <path d="M44 66 52 69V97L48 93 44 94Z" fill={hot} />
  </g>,
  [A.MICROSTATE_LOOP_CALIBRATOR]: <g>
    <Block x={18} y={77} w={35} h={12} /><Bearing x={61} y={49} r={42} />
    <path d="M38 51A23 23 0 0 1 84 51" stroke={plate} strokeWidth="5" strokeDasharray="2 5" />
    <path d="M56 53 80 29 65 57Z" fill={hot} /><Lens x={61} y={53} r={8} />
  </g>,
  [A.POLYPHASE_QUADRATURE_TRANSFORM]: <g>
    {[0,1,2].map(i=><ellipse key={i} cx="60" cy="60" rx="52" ry="20" transform={`rotate(${i*60} 60 60)`}
      stroke={i===2?hot:metal} strokeWidth="5" />)}
    <Lens r={17} color={plate} /><Lens r={8} color={signal} />
  </g>,
  [A.SMART_FACTORY_FORCE_FEEDBACK]: <g>
    <Block x={14} y={79} w={46} h={9} /><Block x={23} y={36} w={10} h={45} /><Block x={79} y={36} w={10} h={45} />
    <path d="M18 29 49 13H101V34L74 49H18Z" fill={metal} />
    <path d="M18 29H74L101 13M74 29V49" /><path d="M25 34H66V44H25Z" fill={hot} />
    <path d="M43 50H67V63H77V72H33V63H43Z" fill={plate} /><path d="M42 83H77" stroke={hot} strokeWidth="6" />
  </g>,
  [A.KOLMOGOROVS_INFINITESIMAL]: <g transform="rotate(-12 60 60)">
    {[0,90,180,270].map(angle=><path key={angle} transform={`rotate(${angle} 60 60)`}
      d="M35 11V30M48 11V30M61 11V30M74 11V30M87 11V30" stroke={metal} strokeWidth="6" />)}
    <rect x="24" y="24" width="72" height="72" rx="7" fill={shadow} />
    <rect x="31" y="31" width="58" height="58" rx="4" fill={metal} />
    <rect x="39" y="39" width="42" height="42" fill={ink} /><rect x="50" y="50" width="20" height="20" fill={hot} />
    <path d="M60 40V50M60 70V80M40 60H50M70 60H80" stroke={hot} />
  </g>,
  [A.SATOSHIS_PYRAMID]: <g>
    {[0,1,2].map(i => <g key={i} transform={`translate(60 ${87-i*16}) scale(${1-i*.25})`}>
      <path d="M-50 0 0-22 50 0V7L0 28-50 7Z" fill={shadow} />
      <path d="M-50 0 0-24 50 0 0 22Z" fill={i===1?hot:plate} />
      <path d="M-50 0 0 22V28L-50 7Z" fill={metal} />
    </g>)}
    <path d="M60 11 83 49 60 60 37 49Z" fill={hot} /><path d="M60 11V60L37 49Z" fill={plate} />
    <Lens y={46} r={7} />
  </g>,
  [A.HUYGENS_DUTCH_BOOK]: <g>
    <Book cover={metal} />
    <path d="M25 34H47M25 41H41M25 51 49 57" />
    <Bearing x={79} y={55} r={26} /><path d="M78 39V55L89 64" stroke={plate} strokeWidth="4" />
  </g>,
  [A.SHANNONS_VOLATILITY_PUMP]: <g>
    <path d="M21 86V37H45M98 32V84H75" strokeWidth="17" /><path d="M21 86V37H45M98 32V84H75" stroke={metal} strokeWidth="11" />
    <rect x="37" y="19" width="46" height="82" rx="9" fill={shadow} />
    <path d="M38 31H82V89H38Z" fill={ink} /><path d="M41 66H47L53 46 61 76 69 49 74 61H80" stroke={signal} strokeWidth="4" />
    <path d="M34 26H86M34 94H86" stroke={hot} strokeWidth="7" />
  </g>,
  [A.EVERETTS_MIRROR]: <g transform="rotate(22 60 60)">
    <ellipse cx="65" cy="59" rx="34" ry="52" fill={shadow} />
    <ellipse cx="57" cy="59" rx="34" ry="52" fill={hot} />
    <ellipse cx="57" cy="59" rx="27" ry="44" fill={metal} />
    <path d="M33 45Q46 7 67 24L30 66ZM35 80 80 30 83 39 39 89Z" fill={plate} stroke="none" />
    <path d="M57 15 45 54 60 62 52 102 72 56 57 48Z" fill={ink} stroke="none" />
  </g>,
  [A.WURTZITE_FANG]: <g transform="rotate(15 60 60)">
    <Tooth x={64} y={30} /><path d="M51 24 70 33M48 31 65 41" stroke={plate} />
  </g>,
  [A.LONSDALEITE_CLAW]: <g>
    <Tooth x={37} y={43} scale={.72} /><Tooth x={66} y={40} scale={.88} /><Tooth x={96} y={41} scale={.65} />
    <path d="M17 31 37 12 89 15 108 31 68 35Z" fill={metal} /><path d="M59 14 68 35" />
  </g>,
  [A.EXOTHERMIC_DECOMPOSITION]: <g>
    <path d="M60 8Q98 32 80 59L97 41Q122 101 60 110 6 109 24 40L40 56Q62 45 60 8" fill={hot} />
    <path d="M59 47Q20 93 60 103Q93 98 78 68L67 80Z" fill={plate} /><Block x={45} y={77} w={15} h={14} />
  </g>,
  [A.FROTH_RECOVERY]: <g>
    <path d="M14 63 104 63 87 97H33Z" fill={shadow} />
    <ellipse cx="59" cy="64" rx="46" ry="16" fill={metal} />
    <ellipse cx="59" cy="65" rx="39" ry="11" fill={ink} />
    {[[46,57,15],[72,53,17],[61,36,10],[31,35,8],[75,17,7],[89,61,8]].map(([a,b,r],i)=>
      <Lens key={i} x={a} y={b} r={r} color={i%2?signal:plate} />)}
    <path d="M34 90Q59 98 84 90" stroke={hot} strokeWidth="5" />
  </g>,
  [A.OSCILLONS_ANTI_SUN]: <g>
    <Starburst color={metal} /><Bearing r={33} /><circle cx="60" cy="60" r="21" fill={ink} />
    <path d="M39 53Q60 22 79 51M43 75Q60 87 75 75" stroke={plate} />
    <path d="M15 73Q38 77 89 48L103 41" stroke={hot} strokeWidth="4" />
  </g>,
  [A.HEX_MEGA_LOYALTY]: <g>
    {Array.from({length:6},(_,i)=><g key={i} transform={`rotate(${60*i} 60 60)`}>
      <path d="M60 8 76 17V36L60 45 44 36V17Z" fill={metal} />
      <path d="M60 15 70 21V32L60 38 50 32V21Z" fill={ink} /><path d="M56 21H64V32H56Z" fill={hot} />
    </g>)}<Lens color={signal} />
  </g>,
  [A.ABANDONED_HYPERBOLIC_SOLITON]: <g transform="rotate(-18 60 60)">
    {[0,180].map(angle=><g key={angle} transform={`rotate(${angle} 60 60)`}>
      <path d="M16 29Q53 33 60 60Q52 91 16 91Z" fill={shadow} />
      <ellipse cx="16" cy="60" rx="10" ry="32" fill={metal} />
      <ellipse cx="16" cy="60" rx="6" ry="24" fill={ink} />
      <path d="M33 36Q52 60 33 84M45 42Q57 60 45 78" stroke={plate} />
    </g>)}<path d="M6 60H114" stroke={hot} strokeWidth="5" /><Lens r={10} />
  </g>,
  [A.CADASTRAL_MAP]: <g>
    <path d="M10 32 42 19 78 32 110 19V87L78 101 42 87 10 101Z" fill={plate} />
    <path d="M42 19 78 32V101L42 87Z" fill={metal} />
    <path d="M14 55 42 43 78 56 105 45M25 27V92M92 29V93M14 79 42 68 78 81 105 69" strokeWidth="1.4" />
    <path d="M22 81 52 58 72 66 91 42" strokeWidth="8" /><path d="M22 81 52 58 72 66 91 42" stroke={hot} strokeWidth="4" />
    <Lens x={91} y={40} r={10} />
  </g>,
  [A.LABYRINTH_THREAD]: <g transform="rotate(-10 60 60)">
    <rect x="14" y="14" width="92" height="92" rx="8" fill={metal} />
    <path d="M26 96V26H94V93H41V41H78V77H56V56H67" strokeWidth="11" />
    <path d="M26 96V26H94V93H41V41H78V77H56V56H67" stroke={hot} strokeWidth="4" />
    <Lens x={65} y={57} r={8} color={plate} />
  </g>,
  [A.GRAPHENE_SHELL]: <g>
    <path d="M60 9 99 28 111 70 79 105 41 105 9 70 21 28Z" fill={shadow} />
    <path d="M21 28 60 9 99 28 78 43 42 43Z" fill={plate} />
    <path d="M9 70 21 28 42 43 35 73 16 77ZM42 43 78 43 85 73 60 88 35 73Z" fill={metal} />
    <path d="M41 105 35 73M79 105 85 73 104 77M78 43 99 28" />
    <path d="M47 51H73L76 69 60 78 44 69Z" fill={hot} />
  </g>,
  [A.BOLTZMANNS_BRAIN]: <g>
    <Block x={24} y={78} w={36} h={12} />
    <path d="M38 85V60H82V85L60 95Z" fill={metal} />
    <path d="M47 83V68M60 90V66M73 83V68" strokeWidth="5" />
    {[-1,1].map(sign => <g key={sign} transform={`translate(60 0) scale(${sign} 1)`}>
      <path d="M0 26Q7 6 25 21Q38 21 39 36Q56 44 43 63Q43 76 28 75Q15 90 0 74Z" fill={hot} />
      <path d="M24 21Q15 26 19 36T9 49M39 36Q30 36 30 43M43 63Q36 52 22 56T12 67M28 75L26 67" />
      <path d="M8 34Q7 27 14 24M39 47L41 51" stroke={plate} strokeWidth="4" />
    </g>)}
  </g>,
  [A.UNSTABLE_WIRE_PORTAL]: <g>
    <g transform="translate(44 57) rotate(15) scale(.68 1.22) translate(-60 -60)">
      <Bearing color={signal} />
      <circle cx="60" cy="60" r="18" stroke={plate} strokeDasharray="24 7" />
    </g>
    {[0,1,2,3].map(i => <g key={i} transform={`translate(${50+i*16} ${59+i*6})`}>
      <ellipse rx="10" ry="20" strokeWidth="8" />
      <ellipse rx="10" ry="20" stroke={hot} strokeWidth="3.5" />
    </g>)}
    <path d="M99 97L113 100" stroke={plate} strokeWidth="4" />
  </g>,
  [A.BANACH_TARSKI_CATALYST]: <g>
    <path d="M28 39V56L60 71 92 56V39" strokeWidth="8" />
    <path d="M28 39V56L60 71 92 56V39" stroke={signal} strokeWidth="3" />
    <Block x={10} y={22} w={18} face={hot} /><Block x={74} y={22} w={18} face={hot} />
    <Block x={29} y={64} w={31} h={32} />
    <path d="M44 71V102M61 78L92 64M76 72V102M45 57L76 71M44 71L76 57M30 80L60 94 91 79" />
  </g>,
  [A.SUPERLUMINOUS_SUPERNOVA]: <g>
    <Starburst color={hot} />
    <Lens r={29} color={plate} />
    <path d="M47 60L56 56 60 39 64 56 77 60 64 64 60 81 56 64Z" fill={hot} />
    <path d="M30 60C-34 113 151 42 92 47" strokeWidth="7" />
    <path d="M30 60C-34 113 151 42 92 47" stroke={plate} strokeWidth="3" />
  </g>,
  [A.BATTLE_BEACON]: <g>
    <Block x={25} y={84} w={35} h={9} />
    <path d="M39 85L55 38H65L81 85 60 94Z" fill={metal} />
    <path d="M60 94V38H65L81 85Z" fill={shadow} />
    <path d="M45 65L75 74M75 65L45 74" stroke={plate} />
    <Lens y={40} />
    {[-1,1].map(sign => <g key={sign} transform={`translate(60 0) scale(${sign} 1)`}>
      <path d="M21 21Q37 40 21 59M32 12Q55 40 32 68" strokeWidth="9" />
      <path d="M21 21Q37 40 21 59M32 12Q55 40 32 68" stroke={hot} strokeWidth="4" />
    </g>)}
  </g>,
  [A.QUARK_GLUON_HEART]: <g>
    <path d="M60 109 14 61 11 37 24 20 43 16 60 30 77 16 96 20 109 37 106 61Z" fill={hot} />
    <path d="M60 109 32 51 14 61ZM60 109 88 51 106 61ZM88 51L96 20 109 37 106 61Z" fill={shadow} />
    <path d="M11 37L24 20 43 16 32 51 14 61ZM60 30L77 16 96 20 88 51Z" fill={plate} />
    <path d="M32 51L60 30 88 51 60 109Z" fill={ink} />
    {[0,60,120].map(angle => <ellipse key={angle} transform={`rotate(${angle} 60 57)`}
      cx="60" cy="57" rx="21" ry="9" stroke={plate} strokeWidth="2" />)}
    <Lens y={57} r={7} color={signal} />
  </g>,
};

export function ArtifactArt({ id, size }: { id: ArtifactId; size: number }) {
  return <svg className="artifact-art" viewBox="0 0 120 120" width={size} height={size}
    fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" data-artifact={id}>
    {models[id]}
  </svg>;
}
