import React, { useState, useMemo } from 'react';
import { FileUpload } from './components/FileUpload';
import { DataTable } from './components/DataTable';
import { MindMap } from './components/MindMap';
import { RawMetricRow } from './types';
import { buildHierarchy } from './services/excelService';
import { BarChart3 } from 'lucide-react';

const App: React.FC = () => {
  const [data, setData] = useState<RawMetricRow[]>([]);

  const processedData = useMemo(() => {
    if (data.length === 0) return null;
    return buildHierarchy(data);
  }, [data]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-brand-500 rounded-lg text-white shadow-lg shadow-brand-500/30">
                <BarChart3 className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-brand-700 to-brand-500 bg-clip-text text-transparent">
                  指标分析维度可视化
                </h1>
                <p className="text-xs text-slate-500 hidden sm:block">Metric Dimension Visualizer</p>
              </div>
            </div>
            <div className="text-sm text-slate-500">
               v1.0.0
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        
        {/* Section 1: Upload */}
        <section className="space-y-4">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">数据导入</h2>
            <p className="text-slate-500 mt-2">上传包含指标定义的 Excel 文件以开始分析</p>
          </div>
          <FileUpload onDataLoaded={setData} />
        </section>

        {data.length > 0 && (
          <>
            {/* Section 2: Table Data */}
            <section className="animate-fade-in-up">
              <DataTable data={data} />
            </section>

            {/* Section 3: Visualization */}
            <section className="animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
               <MindMap data={processedData} />
            </section>
          </>
        )}
      </main>
      
      {/* Footer */}
      <footer className="border-t border-slate-200 mt-20 py-8 bg-white">
        <div className="max-w-7xl mx-auto px-4 text-center text-slate-400 text-sm">
          &copy; {new Date().getFullYear()} Metric Dimension Visualizer. Powered by React, D3.js & Tailwind.
        </div>
      </footer>
    </div>
  );
};

export default App;
