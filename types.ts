export interface RawMetricRow {
  subjectArea: string; // 主题域
  dimensionName: string; // 维度名称
  parentDimension: string | null; // 父维度名称
  members: string; // 维度成员
}

export interface ProcessedNode {
  id: string;
  name: string;
  type: 'root' | 'subject' | 'dimension';
  members?: string[];
  children: ProcessedNode[];
  parentId?: string;
  subjectArea?: string; // To track where this node belongs
}

export interface ParsedSheetData {
  rows: RawMetricRow[];
  hierarchy: ProcessedNode;
}
