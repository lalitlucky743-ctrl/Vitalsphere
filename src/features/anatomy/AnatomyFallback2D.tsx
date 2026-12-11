import {
  ANATOMY_REGIONS,
  ANATOMY_STRUCTURES,
  type AnatomyRegionId,
  type AnatomyStructureId,
} from './anatomyData';

interface AnatomyFallback2DProps {
  selectedRegion: AnatomyRegionId;
  selectedStructure?: AnatomyStructureId | null;
  onSelectRegion: (region: AnatomyRegionId) => void;
  onSelectStructure?: (structure: AnatomyStructureId) => void;
  heartRateBpm: number;
  reasonLabel: string;
}

export function AnatomyFallback2D({
  selectedRegion,
  selectedStructure = null,
  onSelectRegion,
  onSelectStructure,
  heartRateBpm,
  reasonLabel,
}: AnatomyFallback2DProps) {
  const activeColor = selectedStructure
    ? ANATOMY_STRUCTURES[selectedStructure].accentHex
    : ANATOMY_REGIONS[selectedRegion].accentHex;

  const regionFill = (id: AnatomyRegionId) =>
    selectedRegion === id ? ANATOMY_REGIONS[id].accentHex : '#334155';

  const regionOpacity = (id: AnatomyRegionId) => (selectedRegion === id ? 0.55 : 0.3);

  const pickStructure = (structure: AnatomyStructureId, fallbackRegion: AnatomyRegionId) => {
    if (onSelectStructure) {
      onSelectStructure(structure);
    } else {
      onSelectRegion(fallbackRegion);
    }
  };

  return (
    <div className="h-full w-full flex flex-col items-center justify-center p-6 bg-slate-950/95 text-slate-100 rounded-xl border border-slate-800 relative">
      <p className="text-xs text-slate-400 mb-3 text-center">
        {reasonLabel} · Click any region or organ below to inspect educational anatomy notes.
      </p>

      <svg
        viewBox="0 0 260 440"
        className="w-56 h-[380px] max-w-full"
        role="img"
        aria-label="Interactive 2D anatomical diagram"
      >
        {/* Pedestal */}
        <ellipse cx="130" cy="418" rx="68" ry="12" fill="#1E293B" stroke="#38BDF8" strokeOpacity="0.4" />

        {/* Head & Brain */}
        <g
          onClick={() => onSelectRegion('head')}
          className="cursor-pointer transition-opacity"
          role="button"
          tabIndex={0}
          aria-label="Select Head and Cranium"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectRegion('head');
            }
          }}
        >
          <ellipse
            cx="130"
            cy="52"
            rx="24"
            ry="30"
            fill={regionFill('head')}
            fillOpacity={regionOpacity('head')}
            stroke={selectedRegion === 'head' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          <rect
            x="118"
            y="80"
            width="24"
            height="18"
            rx="6"
            fill={regionFill('head')}
            fillOpacity={regionOpacity('head')}
          />
          <ellipse
            cx="130"
            cy="44"
            rx="14"
            ry="13"
            fill={selectedStructure === 'brain' ? '#38BDF8' : '#F4B6C2'}
            fillOpacity="0.85"
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('brain', 'head');
            }}
          />
        </g>

        {/* Chest, Lungs & Heart */}
        <g
          onClick={() => onSelectRegion('chest')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Select Chest and Thorax"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectRegion('chest');
            }
          }}
        >
          <rect
            x="84"
            y="98"
            width="92"
            height="84"
            rx="22"
            fill={regionFill('chest')}
            fillOpacity={regionOpacity('chest')}
            stroke={selectedRegion === 'chest' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          {/* Bilateral Lungs */}
          <ellipse
            cx="111"
            cy="136"
            rx="15"
            ry="24"
            fill={selectedStructure === 'lungs' ? '#60A5FA' : '#E598AA'}
            fillOpacity="0.72"
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('lungs', 'chest');
            }}
          />
          <ellipse
            cx="149"
            cy="136"
            rx="15"
            ry="24"
            fill={selectedStructure === 'lungs' ? '#60A5FA' : '#E598AA'}
            fillOpacity="0.72"
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('lungs', 'chest');
            }}
          />
          {/* Heart */}
          <circle
            cx="138"
            cy="139"
            r="12"
            fill={selectedStructure === 'heart' ? '#FB7185' : '#F43F5E'}
            stroke="#FFF1F2"
            strokeWidth={selectedStructure === 'heart' ? 2 : 0.75}
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('heart', 'chest');
            }}
          />
        </g>

        {/* Abdomen, Liver & Kidneys */}
        <g
          onClick={() => onSelectRegion('abdomen')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Select Abdomen and Core"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectRegion('abdomen');
            }
          }}
        >
          <rect
            x="92"
            y="186"
            width="76"
            height="72"
            rx="18"
            fill={regionFill('abdomen')}
            fillOpacity={regionOpacity('abdomen')}
            stroke={selectedRegion === 'abdomen' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          <ellipse
            cx="116"
            cy="206"
            rx="16"
            ry="10"
            fill={selectedStructure === 'liver_stomach' ? '#F59E0B' : '#963532'}
            fillOpacity="0.85"
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('liver_stomach', 'abdomen');
            }}
          />
          <ellipse
            cx="144"
            cy="214"
            rx="12"
            ry="9"
            fill={selectedStructure === 'liver_stomach' ? '#FBBF24' : '#D98276'}
            fillOpacity="0.85"
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('liver_stomach', 'abdomen');
            }}
          />
          <ellipse
            cx="114"
            cy="236"
            rx="7"
            ry="10"
            fill={selectedStructure === 'kidneys' ? '#34D399' : '#9D3B46'}
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('kidneys', 'abdomen');
            }}
          />
          <ellipse
            cx="146"
            cy="232"
            rx="7"
            ry="10"
            fill={selectedStructure === 'kidneys' ? '#34D399' : '#9D3B46'}
            onClick={(e) => {
              e.stopPropagation();
              pickStructure('kidneys', 'abdomen');
            }}
          />
        </g>

        {/* Arms + Brachial vessels */}
        <g
          onClick={() => onSelectRegion('arms')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Select Upper Extremities"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectRegion('arms');
            }
          }}
        >
          <rect
            x="52"
            y="102"
            width="24"
            height="136"
            rx="12"
            fill={regionFill('arms')}
            fillOpacity={regionOpacity('arms')}
            stroke={selectedRegion === 'arms' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          <rect
            x="184"
            y="102"
            width="24"
            height="136"
            rx="12"
            fill={regionFill('arms')}
            fillOpacity={regionOpacity('arms')}
            stroke={selectedRegion === 'arms' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          <line x1="64" y1="114" x2="64" y2="225" stroke="#EF4444" strokeWidth="2.5" strokeOpacity="0.8" />
          <line x1="196" y1="114" x2="196" y2="225" stroke="#EF4444" strokeWidth="2.5" strokeOpacity="0.8" />
        </g>

        {/* Legs + Femoral vessels */}
        <g
          onClick={() => onSelectRegion('legs')}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Select Lower Extremities"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectRegion('legs');
            }
          }}
        >
          <rect
            x="94"
            y="264"
            width="28"
            height="148"
            rx="14"
            fill={regionFill('legs')}
            fillOpacity={regionOpacity('legs')}
            stroke={selectedRegion === 'legs' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          <rect
            x="138"
            y="264"
            width="28"
            height="148"
            rx="14"
            fill={regionFill('legs')}
            fillOpacity={regionOpacity('legs')}
            stroke={selectedRegion === 'legs' ? activeColor : '#64748B'}
            strokeWidth="2"
          />
          <line x1="108" y1="274" x2="108" y2="395" stroke="#EF4444" strokeWidth="2.5" strokeOpacity="0.78" />
          <line x1="152" y1="274" x2="152" y2="395" stroke="#EF4444" strokeWidth="2.5" strokeOpacity="0.78" />
        </g>
      </svg>

      <p className="mt-2 text-xs font-mono tabular-nums text-slate-400">
        Cardiac reference rate: {heartRateBpm} bpm
      </p>
    </div>
  );
}
