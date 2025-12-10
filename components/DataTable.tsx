import React from 'react';
import { RawMetricRow } from '../types';

interface DataTableProps {
  data: RawMetricRow[];
}

export const DataTable: React.FC<DataTableProps> = ({ data }) => {
  if (data.length === 0) return null;

  return (
    <div className="mt-8 bg-white shadow-sm rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
        <h3 className="text-lg font-medium text-slate-900">数据预览 ({data.length} 条记录)</h3>
      </div>
      <div className="overflow-x-auto max-h-[400px]">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50 sticky top-0 z-10">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">主题域</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">维度名称</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">父维度名称</th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">维度成员</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {data.map((row, idx) => (
              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{row.subjectArea}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{row.dimensionName}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{row.parentDimension || '-'}</td>
                <td className="px-6 py-4 text-sm text-slate-500 break-words max-w-xs">
                  {row.members.length > 50 ? row.members.substring(0, 50) + '...' : row.members}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
