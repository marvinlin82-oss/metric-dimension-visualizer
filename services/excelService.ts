import * as XLSX from 'xlsx';
import { RawMetricRow, ProcessedNode } from '../types';

export const parseExcelFile = async (file: File): Promise<RawMetricRow[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // Parse to JSON
        const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];

        if (jsonData.length < 2) {
          throw new Error("File is empty or missing headers");
        }

        // Assume first row is header. We map based on index or heuristic.
        // Expected: 主题域, 维度名称, 父维度名称, 维度成员
        const headers = jsonData[0].map(h => String(h).trim());
        
        const subjectIdx = headers.indexOf('主题域');
        const nameIdx = headers.indexOf('维度名称');
        const parentIdx = headers.indexOf('父维度名称'); // Note: prompt said "父维度名名称" but likely typo, checking fuzzy
        const parentIdxFuzzy = headers.findIndex(h => h.includes('父维度'));
        const memberIdx = headers.indexOf('维度成员');

        const finalParentIdx = parentIdx !== -1 ? parentIdx : parentIdxFuzzy;

        if (subjectIdx === -1 || nameIdx === -1 || finalParentIdx === -1 || memberIdx === -1) {
          throw new Error("Missing required columns: 主题域, 维度名称, 父维度名称, 维度成员");
        }

        const rows: RawMetricRow[] = [];

        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.length === 0) continue;

          const subjectArea = row[subjectIdx] ? String(row[subjectIdx]).trim() : '';
          const dimensionName = row[nameIdx] ? String(row[nameIdx]).trim() : '';
          
          if (!subjectArea || !dimensionName) continue; // Skip invalid rows

          rows.push({
            subjectArea,
            dimensionName,
            parentDimension: row[finalParentIdx] ? String(row[finalParentIdx]).trim() : null,
            members: row[memberIdx] ? String(row[memberIdx]).trim() : ''
          });
        }

        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
};

export const buildHierarchy = (rows: RawMetricRow[]): ProcessedNode => {
  // 1. Group by Subject Area
  const subjects = new Map<string, RawMetricRow[]>();
  rows.forEach(row => {
    if (!subjects.has(row.subjectArea)) {
      subjects.set(row.subjectArea, []);
    }
    subjects.get(row.subjectArea)?.push(row);
  });

  const rootChildren: ProcessedNode[] = [];

  // 2. Build trees for each subject
  subjects.forEach((subjectRows, subjectName) => {
    
    // Map dimensionName -> Node for this subject
    const nodeMap = new Map<string, ProcessedNode>();
    const roots: ProcessedNode[] = [];

    // Initialize nodes
    subjectRows.forEach(row => {
      nodeMap.set(row.dimensionName, {
        id: `${subjectName}-${row.dimensionName}`,
        name: row.dimensionName,
        type: 'dimension',
        members: row.members.split(/[，,]/).map(s => s.trim()).filter(Boolean), // Support CN and EN comma
        children: [],
        subjectArea: subjectName
      });
    });

    // Link parents to children
    subjectRows.forEach(row => {
      const node = nodeMap.get(row.dimensionName)!;
      if (row.parentDimension && nodeMap.has(row.parentDimension)) {
        const parent = nodeMap.get(row.parentDimension)!;
        parent.children.push(node);
        node.parentId = parent.id;
      } else {
        // Top level in this subject
        roots.push(node);
      }
    });

    rootChildren.push({
      id: `subj-${subjectName}`,
      name: subjectName,
      type: 'subject',
      children: roots,
      subjectArea: subjectName
    });
  });

  return {
    id: 'root',
    name: '维度标准体系',
    type: 'root',
    children: rootChildren
  };
};
