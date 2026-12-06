import type { PaperSpacing, QuestionVisual } from '../../engine/types';
import { AreaModelSVG } from './AreaModelSVG';
import { BarChartSVG } from './BarChartSVG';
import { CarrollDiagramSVG } from './CarrollDiagramSVG';
import { Cartesian4QSVG } from './Cartesian4QSVG';
import { CartesianQ1SVG } from './CartesianQ1SVG';
import { CompassGridSVG } from './CompassGridSVG';
import { CompositeGridSVG } from './CompositeGridSVG';
import { DecimalPlaceValueSVG } from './DecimalPlaceValueSVG';
import { DecimalGridSVG, PartWholeBondSVG } from './DecimalVisualsSVG';
import { DisplacementCylinderSVG } from './DisplacementCylinderSVG';
import { DotArraySVG } from './DotArraySVG';
import { DoubleNumberLineSVG } from './DoubleNumberLineSVG';
import { FractionBarSVG } from './FractionBarSVG';
import { FractionModelSVG } from './FractionModelSVG';
import { IntegerCountersSVG } from './IntegerCountersSVG';
import { IsometricCubesSVG } from './IsometricCubesSVG';
import { LikelihoodScaleSVG } from './LikelihoodScaleSVG';
import { LineGraphSVG } from './LineGraphSVG';
import { MvrMoneySVG } from './MvrMoneySVG';
import { NumberLineSVG } from './NumberLineSVG';
import { PieChartSVG } from './PieChartSVG';
import { PlaceValueChartSVG } from './PlaceValueChartSVG';
import { Prism3DSVG } from './Prism3DSVG';
import { ProtractorAngleSVG } from './ProtractorAngleSVG';
import { ShapeGeometrySVG } from './ShapeGeometrySVG';
import { SolidNetSVG } from './SolidNetSVG';
import { TimelineSVG } from './TimelineSVG';
import { VennDiagramSVG } from './VennDiagramSVG';

export type VisualRenderMode = 'question' | 'answer' | 'interactive';

export interface QuestionVisualRendererProps {
  visual: QuestionVisual;
  mode?: VisualRenderMode;
  spacing?: PaperSpacing;
  compact?: boolean;
  fitContainer?: boolean;
  onColumnSelect?: (index: number) => void;
}

export function QuestionVisualRenderer({
  visual,
  mode = 'question',
  spacing,
  compact = false,
  fitContainer = false,
  onColumnSelect,
}: QuestionVisualRendererProps) {
  let content;
  switch (visual.type) {
    case 'place-value-chart':
      content = (
        <PlaceValueChartSVG
          visual={visual}
          mode={mode}
          onColumnSelect={onColumnSelect}
        />
      );
      break;
    case 'area-model':
      content = <AreaModelSVG visual={visual} mode={mode} />;
      break;
    case 'decimal-grid-100':
      content = <DecimalGridSVG visual={visual} mode={mode} />;
      break;
    case 'part-whole-bond':
      content = <PartWholeBondSVG visual={visual} mode={mode} />;
      break;
    case 'venn-diagram':
      content = <VennDiagramSVG visual={visual} mode={mode} />;
      break;
    case 'integer-counters':
      content = <IntegerCountersSVG visual={visual} mode={mode} />;
      break;
    case 'protractor-angle':
      content = <ProtractorAngleSVG visual={visual} mode={mode} />;
      break;
    case 'number-line':
      content = <NumberLineSVG visual={visual} mode={mode} />;
      break;
    case 'dot-array':
      content = <DotArraySVG visual={visual} mode={mode} />;
      break;
    case 'fraction-bar':
      content = <FractionBarSVG visual={visual} mode={mode} />;
      break;
    case 'decimal-place-value':
      content = <DecimalPlaceValueSVG visual={visual} mode={mode} />;
      break;
    case 'composite-grid':
      content = <CompositeGridSVG visual={visual} mode={mode} />;
      break;
    case 'timeline':
      content = <TimelineSVG visual={visual} mode={mode} />;
      break;
    case 'shape-geometry':
      content = <ShapeGeometrySVG visual={visual} mode={mode} />;
      break;
    case 'compass-grid':
      content = <CompassGridSVG visual={visual} mode={mode} />;
      break;
    case 'isometric-cubes':
      content = <IsometricCubesSVG visual={visual} mode={mode} />;
      break;
    case 'cartesian-q1':
      content = <CartesianQ1SVG visual={visual} mode={mode} />;
      break;
    case 'bar-chart':
      content = <BarChartSVG visual={visual} mode={mode} />;
      break;
    case 'line-graph':
      content = <LineGraphSVG visual={visual} mode={mode} />;
      break;
    case 'carroll-diagram':
      content = <CarrollDiagramSVG visual={visual} mode={mode} />;
      break;
    case 'likelihood-scale':
      content = <LikelihoodScaleSVG visual={visual} mode={mode} />;
      break;
    case 'fraction-model':
      content = <FractionModelSVG visual={visual} mode={mode} />;
      break;
    case 'mvr-money':
      content = <MvrMoneySVG visual={visual} mode={mode} />;
      break;
    case 'cartesian-4q':
      content = <Cartesian4QSVG visual={visual} mode={mode} />;
      break;
    case 'double-number-line':
      content = <DoubleNumberLineSVG visual={visual} mode={mode} />;
      break;
    case 'solid-net':
      content = <SolidNetSVG visual={visual} mode={mode} />;
      break;
    case 'prism-3d':
      content = <Prism3DSVG visual={visual} mode={mode} />;
      break;
    case 'displacement-cylinder':
      content = <DisplacementCylinderSVG visual={visual} mode={mode} />;
      break;
    case 'pie-chart':
      content = <PieChartSVG visual={visual} mode={mode} />;
      break;
  }

  const effectiveSpacing: PaperSpacing =
    spacing ?? (compact ? 'compact' : 'standard');

  // Print-safe vertical bounding constraints preserving exact SVG aspect ratios via viewBox
  const maxHeightClass =
    mode === 'answer'
      ? effectiveSpacing === 'compact'
        ? '[&>svg]:max-h-[95px]'
        : effectiveSpacing === 'spacious'
          ? '[&>svg]:max-h-[130px]'
          : '[&>svg]:max-h-[115px]'
      : effectiveSpacing === 'compact'
        ? '[&>svg]:max-h-[110px]'
        : effectiveSpacing === 'spacious'
          ? '[&>svg]:max-h-[165px]'
          : '[&>svg]:max-h-[145px]';

  const constraintClass = fitContainer
    ? 'flex h-full w-full min-h-0 min-w-0 items-center justify-center [&>svg]:block [&>svg]:h-full [&>svg]:w-full [&>svg]:max-h-full [&>svg]:max-w-full'
    : `flex max-w-full items-start [&>svg]:h-auto ${maxHeightClass} [&>svg]:w-auto [&>svg]:max-w-full`;

  return <div className={constraintClass}>{content}</div>;
}
