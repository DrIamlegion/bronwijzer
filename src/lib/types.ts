export type Run = { text: string; italic?: boolean };

export type Author = { surname: string; initials: string };

export type ListEntry = {
  id: string;
  runs: Run[];
  plain: string;
  sortKey: string;
  origin: string;
};

export type FieldDef = {
  key: string;
  label: string;
  placeholder?: string;
  hint?: string;
  type?: 'text' | 'date';
  full?: boolean;
  optional?: boolean;
};

export type BuildResult = {
  parenthetical: string;
  narrative: string;
  reference: Run[];
  sortKey: string;
  note?: string;
  quote?: { label: string; text: string };
};

export type SourceType = {
  id: string;
  group: string;
  name: string;
  blurb: string;
  fields: FieldDef[];
  example: Record<string, string>;
  build: (values: Record<string, string>) => BuildResult;
};
