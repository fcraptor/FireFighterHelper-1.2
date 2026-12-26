export interface AdrMaterial {
  un: string;
  proc: string;
  poly: boolean;
  name: string;
}

export interface AdrProcedureSubsection {
  title: string;
  items: string[];
}

export interface AdrProcedureSection {
  heading: string;
  subsections: AdrProcedureSubsection[];
}

export interface AdrProcedure {
  number: string;
  title: string;
  sections: AdrProcedureSection[];
}

export interface AdrProceduresDb {
  _generalFirstAid: string[];
  procedures: Record<string, AdrProcedure>;
}

export interface AdrMaterialVariant {
  name: string;
  poly: boolean;
}

export interface AdrProcedureGroup {
  procNumber: string;
  hasPolymerizationRisk: boolean;
  materials: AdrMaterialVariant[];
  procedure: AdrProcedure | null;
}

export type AdrSearchStatus = 'invalid' | 'not_found' | 'found';

export interface AdrSearchResult {
  status: AdrSearchStatus;
  query: string;
  validationError?: string;
  groups: AdrProcedureGroup[];
  totalMaterials: number;
}

export type ProcedureItemKind =
  | 'label'
  | 'warning'
  | 'general_first_aid_ref'
  | 'sub_bullet'
  | 'bullet';

export interface ClassifiedProcedureItem {
  kind: ProcedureItemKind;
  text: string;
  prefix?: string;
}
