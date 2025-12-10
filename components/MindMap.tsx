import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ProcessedNode } from '../types';
import { Layers, Maximize2, Minimize2, Search, X, Filter, Eye, ListFilter } from 'lucide-react';

interface MindMapProps {
  data: ProcessedNode | null;
}

// Extend D3 type to include _children for collapsed state and search flags
type HierarchyNodeWithChildren = d3.HierarchyNode<ProcessedNode> & {
  _children?: d3.HierarchyNode<ProcessedNode>[] | null;
  _isMatch?: boolean; // Is this node a direct match for the search?
  _hasMatchInSubtree?: boolean; // Does this node contain a match in its descendants?
};

type SearchType = 'all' | 'subject' | 'dimension';
type FilterMode = 'highlight' | 'only';

export const MindMap: React.FC<MindMapProps> = ({ data }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 1000, height: 800 });
  
  // Search States
  const [searchTerm, setSearchTerm] = useState('');
  const [searchType, setSearchType] = useState<SearchType>('all');
  const [filterMode, setFilterMode] = useState<FilterMode>('highlight');

  // Store the hierarchy root so we can maintain collapsed/expanded state across renders
  const [rootHierarchy, setRootHierarchy] = useState<HierarchyNodeWithChildren | null>(null);
  // Trigger re-render when we mutate the D3 object (toggle expand/collapse)
  const [renderTrigger, setRenderTrigger] = useState(0);

  // Update dimensions on window resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: Math.max(800, containerRef.current.clientHeight),
        });
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Initialize and Filter Hierarchy
  useEffect(() => {
    if (data) {
      // 1. Create a fresh deep copy of the hierarchy structure for D3
      const root = d3.hierarchy<ProcessedNode>(data) as HierarchyNodeWithChildren;
      
      // Assign unique identifiers and initialize
      root.descendants().forEach((d, i) => {
        (d as any)._id = i; 
      });

      const term = searchTerm.trim().toLowerCase();

      if (term) {
        // --- SEARCH FILTERING LOGIC ---
        
        // Post-order traversal (children before parent) to determine visibility and matching
        root.eachAfter((node) => {
           const nodeType = node.data.type;
           const name = node.data.name.toLowerCase();
           const subject = (node.data.subjectArea || '').toLowerCase();
           
           let isMatch = false;

           // Determine match based on Search Type
           if (searchType === 'all') {
             isMatch = name.includes(term) || subject.includes(term);
           } else if (searchType === 'subject') {
             // If node is subject, match name. If node is dimension, check its subjectArea property?
             // Usually user wants to find the Subject Node itself.
             if (nodeType === 'subject') {
                isMatch = name.includes(term);
             } else if (nodeType === 'dimension') {
                // Optional: match dimension if its subject matches? 
                // Let's strictly match what the node represents.
                isMatch = false; 
             }
           } else if (searchType === 'dimension') {
             if (nodeType === 'dimension') {
                isMatch = name.includes(term);
             }
           }

           // Root never matches directly, but always persists
           if (nodeType === 'root') isMatch = false;

           node._isMatch = isMatch;

           // Check children status (calculated in previous iterations due to post-order)
           // In 'Highlight' mode, we consider all children 'kept' effectively, 
           // but for expansion logic we care if they have a match.
           // In 'Only' mode, children are only kept if they are matches or have matches.
           
           let hasMatchingDescendant = false;
           if (node.children) {
             hasMatchingDescendant = node.children.some(c => (c as any)._isMatch || (c as any)._hasMatchInSubtree);
           }
           
           node._hasMatchInSubtree = hasMatchingDescendant;

           // --- DECISION: Keep or Remove? ---
           if (filterMode === 'only') {
               // In 'Only Results' mode:
               // Keep if: It matches OR it has a matching descendant OR it is Root
               const keep = isMatch || hasMatchingDescendant || node.depth === 0;
               
               if (!keep) {
                   (node as any)._remove = true;
               }
           } 
           // In 'Highlight' mode, we don't remove anything based on match.
        });

        // Pre-order traversal to Apply Changes (Pruning & Expansion)
        root.eachBefore((node) => {
           // 1. Pruning (Only applies if _remove was set in 'only' mode)
           if (node.children) {
             node.children = node.children.filter(c => !(c as any)._remove);
             if (node.children.length === 0) node.children = null;
           }

           // 2. Expansion Logic
           // If a node has a matching descendant, it MUST be expanded to show the path.
           // This applies to both modes.
           if (node._hasMatchInSubtree) {
               // Expand: If data is in _children, move to children
               if (node._children) {
                   node.children = node._children;
                   node._children = null;
               }
               // Re-filter children if we just expanded them (specifically for 'only' mode logic safety)
               if (filterMode === 'only' && node.children) {
                   node.children = node.children.filter(c => !(c as any)._remove);
                   if (node.children.length === 0) node.children = null;
               }
           } else {
               // If it's not on the path to a match:
               // In 'Highlight' mode: We might want to collapse unrelated branches to reduce noise? 
               // Or keep them as is? Let's collapse unrelated branches for clarity if a search is active.
               if (node.depth >= 1 && node.children && !node._isMatch) {
                   // Collapse unrelated nodes to focus on results
                   node._children = node.children;
                   node.children = null;
               }
           }
        });

      } else {
        // --- DEFAULT INITIALIZATION (No Search) ---
        // Collapse to Level 2 (Subjects visible, Dimensions hidden) by default
        root.descendants().forEach(d => {
            if (d.depth >= 2 && d.children) {
                d._children = d.children;
                d.children = null;
            }
        });
      }

      setRootHierarchy(root);
    } else {
      setRootHierarchy(null);
    }
  }, [data, searchTerm, searchType, filterMode]);

  // Helper to force update
  const refresh = () => setRenderTrigger(prev => prev + 1);

  // Toggle node expansion
  const toggleNode = (d: HierarchyNodeWithChildren) => {
    if (d.children) {
      d._children = d.children;
      d.children = null;
    } else {
      d.children = d._children;
      d._children = null;
    }
    refresh();
  };

  // Expand/Collapse functions
  const expandAll = () => {
    if (!rootHierarchy) return;
    rootHierarchy.descendants().forEach(d => {
        if (d._children) {
            d.children = d._children;
            d._children = null;
        }
    });
    refresh();
  };

  const collapseAll = () => {
    if (!rootHierarchy) return;
    rootHierarchy.descendants().forEach(d => {
      if (d.depth > 0 && d.children) {
        d._children = d.children;
        d.children = null;
      }
    });
    refresh();
  };

  const setLevel = (level: number) => {
    if (!rootHierarchy) return;
    expandAll();
    rootHierarchy.descendants().forEach(d => {
        if (d.depth >= level && d.children) {
            d._children = d.children;
            d.children = null;
        }
    });
    refresh();
  };

  // D3 Render Logic
  useEffect(() => {
    if (!rootHierarchy || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); // Clear previous render

    const width = dimensions.width;
    const height = dimensions.height;
    const margin = { top: 20, right: 120, bottom: 20, left: 120 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 3])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);

    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const treeMap = d3.tree<ProcessedNode>()
        .size([innerHeight, innerWidth])
        .separation((a, b) => (a.parent === b.parent ? 1 : 2) / (a.depth || 1));
    
    const treeData = treeMap(rootHierarchy);

    // Links
    g.selectAll(".link")
      .data(treeData.links())
      .enter().append("path")
      .attr("class", "link")
      .attr("d", d3.linkHorizontal<d3.HierarchyPointLink<ProcessedNode>, d3.HierarchyPointNode<ProcessedNode>>()
        .x(d => d.y)
        .y(d => d.x)
      )
      .attr("fill", "none")
      .attr("stroke", d => {
          // If searching, dim non-path links?
          return "#cbd5e1";
      })
      .attr("stroke-width", 1.5);

    // Cross-reference Links
    const visibleNodes = treeData.descendants();
    const nameToNodes = new Map<string, d3.HierarchyPointNode<ProcessedNode>[]>();
    
    visibleNodes.forEach(node => {
        if (node.data.type === 'dimension') {
            const name = node.data.name;
            if (!nameToNodes.has(name)) {
                nameToNodes.set(name, []);
            }
            nameToNodes.get(name)?.push(node);
        }
    });

    nameToNodes.forEach((nodes, name) => {
        if (nodes.length > 1) {
            for (let i = 0; i < nodes.length - 1; i++) {
                const source = nodes[i];
                const target = nodes[i + 1];
                g.append("path")
                    .attr("d", `M${source.y},${source.x} Q${(source.y + target.y)/2},${(source.x + target.x)/2 + 50} ${target.y},${target.x}`)
                    .attr("fill", "none")
                    .attr("stroke", "#f59e0b")
                    .attr("stroke-width", 2)
                    .attr("stroke-dasharray", "5,5")
                    .attr("opacity", 0.6)
                    .attr("pointer-events", "none");
            }
        }
    });

    // Nodes
    const nodes = g.selectAll(".node")
      .data(visibleNodes)
      .enter().append("g")
      .attr("class", d => `node cursor-pointer`)
      .attr("transform", d => `translate(${d.y},${d.x})`)
      .on("click", (event, d) => {
        event.stopPropagation();
        toggleNode(d as HierarchyNodeWithChildren);
      });

    // Node Circles
    nodes.append("circle")
      .attr("r", d => (d as HierarchyNodeWithChildren)._isMatch ? 8 : 6)
      .attr("fill", d => {
        const node = d as HierarchyNodeWithChildren;
        if (node._isMatch) return "#ec4899"; // Match: Pink
        if (node._children && node._children.length > 0) return "#fef3c7"; // Collapsed: Amber Light
        if (d.data.type === 'root') return "#0f172a";
        if (d.data.type === 'subject') return "#0ea5e9";
        return "#ffffff";
      })
      .attr("stroke", d => {
        const node = d as HierarchyNodeWithChildren;
        if (node._isMatch) return "#be185d"; // Match Border: Dark Pink
        if (d.data.type === 'dimension') {
            const isShared = (nameToNodes.get(d.data.name)?.length || 0) > 1;
            return isShared ? "#f59e0b" : "#0ea5e9";
        }
        if (d.data.type === 'root') return "#0f172a";
        return "none"; 
      })
      .attr("stroke-width", d => {
         const node = d as HierarchyNodeWithChildren;
         if (node._isMatch) return 3;
         if (node._children && node._children.length > 0) return 3;
         return 2;
      });

    // Node Labels
    nodes.append("text")
      .attr("dy", ".35em")
      .attr("x", d => (d.children || (d as HierarchyNodeWithChildren)._children) ? -16 : 16) 
      .style("text-anchor", d => (d.children || (d as HierarchyNodeWithChildren)._children) ? "end" : "start")
      .text(d => d.data.name)
      .attr("class", "text-xs font-sans select-none")
      .style("fill", d => (d as HierarchyNodeWithChildren)._isMatch ? "#be185d" : "#334155")
      .style("font-weight", d => (d.data.type === 'subject' || (d as HierarchyNodeWithChildren)._isMatch) ? "bold" : "normal")
      .style("font-size", d => (d as HierarchyNodeWithChildren)._isMatch ? "14px" : "12px")
      .style("text-shadow", "0 1px 0 #fff, 1px 0 0 #fff, 0 -1px 0 #fff, -1px 0 0 #fff");

    // Tooltips
    nodes.append("title")
      .text(d => {
        let txt = d.data.name;
        if (d.data.members && d.data.members.length > 0) {
            txt += `\n成员: ${d.data.members.join(', ')}`;
        }
        if ((d as HierarchyNodeWithChildren)._children) {
             txt += `\n(点击展开)`;
        }
        return txt;
      });

  }, [rootHierarchy, dimensions, renderTrigger]);

  if (!data) return null;

  return (
    <div className="mt-8 bg-white shadow-xl rounded-lg border border-slate-200 overflow-hidden flex flex-col h-[850px]" ref={containerRef}>
      {/* Control Bar */}
      <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
         <div>
            <h3 className="text-lg font-medium text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-brand-600" />
                维度关系思维导图
            </h3>
         </div>
         
         <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-4">
            
            {/* Search Controls */}
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center bg-white p-2 rounded-lg border border-slate-200 shadow-sm">
                
                {/* Search Type Selector */}
                <div className="relative">
                    <select 
                        value={searchType}
                        onChange={(e) => setSearchType(e.target.value as SearchType)}
                        className="appearance-none bg-slate-50 border border-slate-300 text-slate-700 py-1.5 pl-3 pr-8 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 cursor-pointer hover:bg-slate-100"
                    >
                        <option value="all">全部</option>
                        <option value="subject">主题域</option>
                        <option value="dimension">维度名称</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
                        <Filter className="h-3 w-3" />
                    </div>
                </div>

                {/* Search Input */}
                <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-slate-400 group-focus-within:text-brand-500" />
                    </div>
                    <input 
                        type="text" 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="输入关键字..."
                        className="block w-48 pl-10 pr-8 py-1.5 border border-slate-300 rounded-md leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 sm:text-sm"
                    />
                    {searchTerm && (
                        <button 
                            onClick={() => setSearchTerm('')}
                            className="absolute inset-y-0 right-0 pr-2 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                {/* Filter Mode Radio/Toggle */}
                {searchTerm && (
                    <div className="flex bg-slate-100 rounded p-0.5 ml-0 sm:ml-2">
                         <button 
                            onClick={() => setFilterMode('highlight')}
                            className={`px-3 py-1 text-xs rounded-sm transition-all flex items-center gap-1 ${filterMode === 'highlight' ? 'bg-white shadow-sm text-brand-600 font-medium' : 'text-slate-500 hover:text-slate-700'}`}
                            title="高亮显示查询结果 (显示全部结构)"
                         >
                            <Eye className="w-3 h-3" /> 高亮
                         </button>
                         <button 
                            onClick={() => setFilterMode('only')}
                            className={`px-3 py-1 text-xs rounded-sm transition-all flex items-center gap-1 ${filterMode === 'only' ? 'bg-white shadow-sm text-brand-600 font-medium' : 'text-slate-500 hover:text-slate-700'}`}
                            title="只显示查询结果 (隐藏不相关节点)"
                         >
                            <ListFilter className="w-3 h-3" /> 只看结果
                         </button>
                    </div>
                )}
            </div>

            {/* Tree Controls */}
            <div className="flex items-center gap-2">
                <div className="flex bg-white rounded-md shadow-sm border border-slate-300 divide-x divide-slate-300 overflow-hidden">
                    <button 
                        onClick={expandAll}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-brand-600 transition-colors flex items-center gap-1"
                        title="全部展开"
                    >
                        <Maximize2 className="w-3.5 h-3.5" /> <span className="hidden 2xl:inline">展开</span>
                    </button>
                    <button 
                        onClick={collapseAll}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-brand-600 transition-colors flex items-center gap-1"
                        title="全部折叠"
                    >
                        <Minimize2 className="w-3.5 h-3.5" /> <span className="hidden 2xl:inline">折叠</span>
                    </button>
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-500 bg-white border border-slate-300 rounded-md px-2 py-1 shadow-sm h-[34px]">
                    <span className="hidden lg:inline mr-1">层级:</span>
                    <button onClick={() => setLevel(1)} className="px-2 py-0.5 rounded hover:bg-brand-50 hover:text-brand-600 transition-colors">主题</button>
                    <button onClick={() => setLevel(2)} className="px-2 py-0.5 rounded hover:bg-brand-50 hover:text-brand-600 transition-colors">维度</button>
                    <button onClick={() => setLevel(3)} className="px-2 py-0.5 rounded hover:bg-brand-50 hover:text-brand-600 transition-colors">明细</button>
                </div>
            </div>
         </div>
      </div>
      
      <div className="flex-1 bg-slate-50 relative overflow-hidden cursor-move">
        <svg ref={svgRef} width="100%" height="100%"></svg>
        
        {/* Legend Overlay */}
        <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-sm text-xs text-slate-600 pointer-events-none">
             <div className="flex items-center gap-2 mb-1">
                <span className="w-3 h-3 rounded-full bg-sky-500"></span>
                <span>标准节点</span>
             </div>
             <div className="flex items-center gap-2 mb-1">
                <span className="w-3 h-3 rounded-full border-2 border-amber-500"></span>
                <span>跨域节点</span>
             </div>
             {searchTerm && (
                 <div className="flex items-center gap-2 mb-1">
                    <span className="w-3 h-3 rounded-full bg-pink-500 border-2 border-pink-700"></span>
                    <span>搜索匹配</span>
                 </div>
             )}
             <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full border-2 border-slate-400 bg-amber-100"></span>
                <span>已折叠 (点击展开)</span>
             </div>
        </div>
      </div>
    </div>
  );
};