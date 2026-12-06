import { createRng } from '../rng';
import type {
  GeneratedWorksheet,
  GeneratorModule,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import { cdc630Generator } from './CDC630';
import { cdh432Generator } from './CDH432';
import { cdh433Generator } from './CDH433';
import { cdh533Generator } from './CDH533';
import { cdh534Generator } from './CDH534';
import { cdh535Generator } from './CDH535';
import { cdh631Generator } from './CDH631';
import { cdh632Generator } from './CDH632';
import { mgm422Generator } from './MGM422';
import { mgm423Generator } from './MGM423';
import { mgm424Generator } from './MGM424';
import { mgm427Generator } from './MGM427';
import { mgm525Generator } from './MGM525';
import { mgm526Generator } from './MGM526';
import { mgm527Generator } from './MGM527';
import { mgm528Generator } from './MGM528';
import { mgm626Generator } from './MGM626';
import { mgm627Generator } from './MGM627';
import { mgm628Generator } from './MGM628';
import { mgm629Generator } from './MGM629';
import { mgp430Generator } from './MGP430';
import { mgp431Generator } from './MGP431';
import { mgp531Generator } from './MGP531';
import { mgp532Generator } from './MGP532';
import { mgp623Generator } from './MGP623';
import { mgp624Generator } from './MGP624';
import { mgp625Generator } from './MGP625';
import { mgs428Generator } from './MGS428';
import { mgs429Generator } from './MGS429';
import { mgs529Generator } from './MGS529';
import { mgs530Generator } from './MGS530';
import { mgs621Generator } from './MGS621';
import { mgs622Generator } from './MGS622';
import { mgt425Generator } from './MGT425';
import { mgt426Generator } from './MGT426';
import { mps401Generator } from './MPS401';
import { mps402Generator } from './MPS402';
import { mps403Generator } from './MPS403';
import { mps501Generator } from './MPS501';
import { mps502Generator } from './MPS502';
import { mps503Generator } from './MPS503';
import { mps601Generator } from './MPS601';
import { mps602Generator } from './MPS602';
import { mps603Generator } from './MPS603';
import { naa605Generator } from './NAA605';
import { naa606Generator } from './NAA606';
import { naa607Generator } from './NAA607';
import { naa608Generator } from './NAA608';
import { naf413Generator } from './NAF413';
import { naf414Generator } from './NAF414';
import { naf415Generator } from './NAF415';
import { naf416Generator } from './NAF416';
import { naf417Generator } from './NAF417';
import { naf418Generator } from './NAF418';
import { naf419Generator } from './NAF419';
import { naf420Generator } from './NAF420';
import { naf421Generator } from './NAF421';
import { naf517Generator } from './NAF517';
import { naf518Generator } from './NAF518';
import { naf519Generator } from './NAF519';
import { naf520Generator } from './NAF520';
import { naf521Generator } from './NAF521';
import { naf522Generator } from './NAF522';
import { naf523Generator } from './NAF523';
import { naf524Generator } from './NAF524';
import { naf612Generator } from './NAF612';
import { naf613Generator } from './NAF613';
import { naf614Generator } from './NAF614';
import { naf615Generator } from './NAF615';
import { naf616Generator } from './NAF616';
import { naf617Generator } from './NAF617';
import { naf618Generator } from './NAF618';
import { nan404Generator } from './NAN404';
import { nan405Generator } from './NAN405';
import { nan406Generator } from './NAN406';
import { nan407Generator } from './NAN407';
import { nan408Generator } from './NAN408';
import { nan504Generator } from './NAN504';
import { nan505Generator } from './NAN505';
import { nan506Generator } from './NAN506';
import { nan507Generator } from './NAN507';
import { nan508Generator } from './NAN508';
import { nan509Generator } from './NAN509';
import { nan510Generator } from './NAN510';
import { nan511Generator } from './NAN511';
import { nan604Generator } from './NAN604';
import { nao409Generator } from './NAO409';
import { nao410Generator } from './NAO410';
import { nao411Generator } from './NAO411';
import { nao412Generator } from './NAO412';
import { nao512Generator } from './NAO512';
import { nao513Generator } from './NAO513';
import { nao514Generator } from './NAO514';
import { nao515Generator } from './NAO515';
import { nao516Generator } from './NAO516';
import { nao609Generator } from './NAO609';
import { nao610Generator } from './NAO610';
import { nao611Generator } from './NAO611';
import { nar619Generator } from './NAR619';
import { nar620Generator } from './NAR620';

const generatorRegistry = new Map<string, GeneratorModule>();

export function registerGenerator(module: GeneratorModule): void {
  generatorRegistry.set(module.outcomeCode.toUpperCase(), module);
}

export function getGenerator(outcomeCode: string): GeneratorModule | undefined {
  return generatorRegistry.get(outcomeCode.toUpperCase());
}

export function hasGenerator(outcomeCode: string): boolean {
  return generatorRegistry.has(outcomeCode.toUpperCase());
}

export function listRegisteredCodes(): string[] {
  return Array.from(generatorRegistry.keys());
}

/**
 * Generates a deterministic worksheet for a registered NIE outcome.
 * Returns null if no generator is registered yet for the outcome.
 */
export function generateWorksheet(
  config: WorksheetConfig,
  outcome: SyllabusOutcome,
): GeneratedWorksheet | null {
  const generator = getGenerator(outcome.code);
  if (!generator) {
    return null;
  }
  const rng = createRng(config.seed);
  return generator.generate(
    {
      ...config,
      seed: rng.seed,
    },
    outcome,
    rng,
  );
}

// Register Wave 1 curriculum generators (6)
registerGenerator(nan404Generator);
registerGenerator(nao410Generator);
registerGenerator(naf418Generator);
registerGenerator(nan511Generator);
registerGenerator(nao515Generator);
registerGenerator(mgp531Generator);

// Register Wave 2 curriculum generators (19)
// Grade 4 Number Concept
registerGenerator(nan405Generator);
registerGenerator(nan406Generator);
registerGenerator(nan407Generator);
registerGenerator(nan408Generator);
// Grade 4 Four Operations & Patterns
registerGenerator(nao409Generator);
registerGenerator(nao411Generator);
registerGenerator(nao412Generator);
registerGenerator(naf413Generator);
// Grade 5 Number Concept
registerGenerator(nan504Generator);
registerGenerator(nan505Generator);
registerGenerator(nan506Generator);
registerGenerator(nan507Generator);
registerGenerator(nan508Generator);
registerGenerator(nan509Generator);
registerGenerator(nan510Generator);
// Grade 5 Four Operations
registerGenerator(nao512Generator);
registerGenerator(nao513Generator);
registerGenerator(nao514Generator);
registerGenerator(nao516Generator);

// Register Wave 3 curriculum generators (15 — completes 100% of Strand 2 Number & Algebra)
// Grade 4 Fractions, Decimals & Money
registerGenerator(naf414Generator);
registerGenerator(naf415Generator);
registerGenerator(naf416Generator);
registerGenerator(naf417Generator);
registerGenerator(naf419Generator);
registerGenerator(naf420Generator);
registerGenerator(naf421Generator);
// Grade 5 Fractions & Decimals
registerGenerator(naf517Generator);
registerGenerator(naf518Generator);
registerGenerator(naf519Generator);
registerGenerator(naf520Generator);
registerGenerator(naf521Generator);
registerGenerator(naf522Generator);
registerGenerator(naf523Generator);
registerGenerator(naf524Generator);

// Register Wave 4 curriculum generators (17 — completes 100% of Strand 3 Measurement & Geometry)
// Grade 4 Measurement & Geometry (10)
registerGenerator(mgm422Generator);
registerGenerator(mgm423Generator);
registerGenerator(mgm424Generator);
registerGenerator(mgt425Generator);
registerGenerator(mgt426Generator);
registerGenerator(mgm427Generator);
registerGenerator(mgs428Generator);
registerGenerator(mgs429Generator);
registerGenerator(mgp430Generator);
registerGenerator(mgp431Generator);
// Grade 5 Measurement & Geometry (7 — MGP531 already registered in Wave 1)
registerGenerator(mgm525Generator);
registerGenerator(mgm526Generator);
registerGenerator(mgm527Generator);
registerGenerator(mgm528Generator);
registerGenerator(mgs529Generator);
registerGenerator(mgs530Generator);
registerGenerator(mgp532Generator);

// Register Wave 5 curriculum generators (11 — completes 100% NIE coverage: 68/68 outcomes)
// Strand 4: Chance & Handling Data (5)
registerGenerator(cdh432Generator);
registerGenerator(cdh433Generator);
registerGenerator(cdh533Generator);
registerGenerator(cdh534Generator);
registerGenerator(cdh535Generator);
// Strand 1: Mathematical Process Skills — Grade 4 (3)
registerGenerator(mps401Generator);
registerGenerator(mps402Generator);
registerGenerator(mps403Generator);
// Strand 1: Mathematical Process Skills — Grade 5 (3)
registerGenerator(mps501Generator);
registerGenerator(mps502Generator);
registerGenerator(mps503Generator);

// Register Grade 6 Wave A curriculum generators (17 — Strand 2 Number & Algebra: 85/100 outcomes)
// Grade 6 Number Concept & Algebra (5)
registerGenerator(nan604Generator);
registerGenerator(naa605Generator);
registerGenerator(naa606Generator);
registerGenerator(naa607Generator);
registerGenerator(naa608Generator);
// Grade 6 Four Operations & Financial Literacy (3)
registerGenerator(nao609Generator);
registerGenerator(nao610Generator);
registerGenerator(nao611Generator);
// Grade 6 Fractions, Decimals & Percentages (7)
registerGenerator(naf612Generator);
registerGenerator(naf613Generator);
registerGenerator(naf614Generator);
registerGenerator(naf615Generator);
registerGenerator(naf616Generator);
registerGenerator(naf617Generator);
registerGenerator(naf618Generator);
// Grade 6 Ratio (2)
registerGenerator(nar619Generator);
registerGenerator(nar620Generator);

// Register Grade 6 Wave B curriculum generators (15 — completes 100/100 KS2 outcomes)
// Grade 6 Measurement & Geometry (9)
registerGenerator(mgs621Generator);
registerGenerator(mgs622Generator);
registerGenerator(mgp623Generator);
registerGenerator(mgp624Generator);
registerGenerator(mgp625Generator);
registerGenerator(mgm626Generator);
registerGenerator(mgm627Generator);
registerGenerator(mgm628Generator);
registerGenerator(mgm629Generator);
// Grade 6 Chance & Handling Data (3)
registerGenerator(cdc630Generator);
registerGenerator(cdh631Generator);
registerGenerator(cdh632Generator);
// Grade 6 Mathematical Process Skills (3)
registerGenerator(mps601Generator);
registerGenerator(mps602Generator);
registerGenerator(mps603Generator);
