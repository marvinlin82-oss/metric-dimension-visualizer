import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { parseExcelFile } from '../services/excelService';
import { RawMetricRow } from '../types';

interface FileUploadProps {
  onDataLoaded: (data: RawMetricRow[]) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processFile = async (file: File) => {
    if (!file) return;
    
    if (!file.name.match(/\.(xlsx|xls)$/)) {
      setStatus('error');
      setMessage('请上传 Excel 文件 (.xlsx, .xls)');
      return;
    }

    setStatus('loading');
    setMessage('正在解析文件...');

    try {
      const rows = await parseExcelFile(file);
      setStatus('success');
      setMessage(`解析成功! 包含 ${rows.length} 个维度定义。`);
      onDataLoaded(rows);
    } catch (err: any) {
      setStatus('error');
      setMessage(`解析失败: ${err.message || '未知错误'}`);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 ease-in-out
          ${isDragging 
            ? 'border-brand-500 bg-brand-50 scale-[1.02]' 
            : 'border-slate-300 hover:border-brand-400 bg-white'
          }
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleChange}
          accept=".xlsx,.xls"
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-4">
          <div className={`p-4 rounded-full ${status === 'success' ? 'bg-green-100' : status === 'error' ? 'bg-red-100' : 'bg-brand-100'}`}>
            {status === 'loading' ? (
              <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
            ) : status === 'success' ? (
              <CheckCircle className="w-8 h-8 text-green-600" />
            ) : status === 'error' ? (
              <AlertCircle className="w-8 h-8 text-red-600" />
            ) : (
              <FileSpreadsheet className="w-8 h-8 text-brand-600" />
            )}
          </div>
          
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-slate-900">
              {status === 'loading' ? '处理中...' : '上传指标定义文件'}
            </h3>
            <p className="text-sm text-slate-500">
              拖拽 Excel 文件到此处，或{' '}
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="text-brand-600 font-medium hover:text-brand-700 hover:underline focus:outline-none"
              >
                点击选择文件
              </button>
            </p>
          </div>
          
          <div className="text-xs text-slate-400 max-w-md mx-auto">
             支持格式: .xlsx, .xls. <br/>
             表格列需包含: <span className="font-mono bg-slate-100 px-1 rounded">主题域</span>, <span className="font-mono bg-slate-100 px-1 rounded">维度名称</span>, <span className="font-mono bg-slate-100 px-1 rounded">父维度名称</span>, <span className="font-mono bg-slate-100 px-1 rounded">维度成员</span>
          </div>
        </div>
      </div>

      {message && (
        <div className={`mt-4 p-4 rounded-lg flex items-center space-x-2 animate-fade-in
          ${status === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 
            status === 'error' ? 'bg-red-50 text-red-800 border border-red-200' : 'bg-slate-50 text-slate-600'}
        `}>
           {status === 'success' && <CheckCircle className="w-5 h-5 flex-shrink-0" />}
           {status === 'error' && <AlertCircle className="w-5 h-5 flex-shrink-0" />}
           <span className="text-sm font-medium">{message}</span>
        </div>
      )}
    </div>
  );
};
