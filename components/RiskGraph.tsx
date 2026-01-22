
import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { Share2, RefreshCw } from 'lucide-react';

const RiskGraph: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [history, setHistory] = useState<any[]>([]);

  const loadData = () => {
    const saved = localStorage.getItem('halal_trace_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  };

  useEffect(() => {
    loadData();
    window.addEventListener('halal_data_updated', loadData);
    return () => window.removeEventListener('halal_data_updated', loadData);
  }, []);

  const graphData = useMemo(() => {
    if (history.length === 0) return { nodes: [], links: [] };

    const nodes: any[] = [{ id: 'Central IQ', type: 'system', risk: 0 }];
    const links: any[] = [];

    history.forEach((doc, docIdx) => {
      const supplierId = `${doc.supplier}-${doc.id}`;
      const isSuspect = doc.riskAssessment.toLowerCase().includes('warning');
      
      nodes.push({ 
        id: supplierId, 
        label: doc.supplier, 
        type: 'supplier', 
        risk: isSuspect ? 80 : 20 
      });

      links.push({ source: 'Central IQ', target: supplierId });

      doc.ingredients.forEach((ing: string, ingIdx: number) => {
        const ingId = `ing-${ing}-${doc.id}`;
        nodes.push({ 
          id: ingId, 
          label: ing, 
          type: 'ingredient', 
          risk: isSuspect ? 50 : 5 
        });
        links.push({ source: supplierId, target: ingId });
      });
    });

    return { nodes, links };
  }, [history]);

  useEffect(() => {
    if (!svgRef.current || graphData.nodes.length === 0) return;

    const width = svgRef.current.clientWidth;
    const height = 600;

    const svg = d3.select(svgRef.current)
      .attr('viewBox', [0, 0, width, height]);

    svg.selectAll('*').remove();

    // Define Arrow markers
    svg.append('defs').append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '-0 -5 10 10')
      .attr('refX', 20)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('xoverflow', 'visible')
      .append('svg:path')
      .attr('d', 'M 0,-5 L 10 ,0 L 0,5')
      .attr('fill', '#334155')
      .style('stroke', 'none');

    const simulation = d3.forceSimulation(graphData.nodes as any)
      .force('link', d3.forceLink(graphData.links).id((d: any) => d.id).distance(d => d.target.type === 'ingredient' ? 60 : 150))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(40));

    const link = svg.append('g')
      .selectAll('line')
      .data(graphData.links)
      .join('line')
      .attr('stroke', '#1e293b')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 1.5)
      .attr('marker-end', 'url(#arrowhead)');

    const node = svg.append('g')
      .selectAll('g')
      .data(graphData.nodes)
      .join('g')
      .call(d3.drag<SVGGElement, any>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended) as any);

    node.append('circle')
      .attr('r', (d: any) => {
        if (d.type === 'system') return 25;
        if (d.type === 'supplier') return 18;
        return 10;
      })
      .attr('fill', (d: any) => {
        if (d.type === 'system') return '#6366f1';
        if (d.risk > 70) return '#ef4444';
        if (d.risk > 40) return '#f59e0b';
        return '#10b981';
      })
      .attr('stroke', '#0f172a')
      .attr('stroke-width', 2);

    node.append('text')
      .text((d: any) => d.label || d.id)
      .attr('x', 24)
      .attr('y', 5)
      .attr('fill', '#94a3b8')
      .style('font-size', (d: any) => d.type === 'ingredient' ? '9px' : '12px')
      .style('font-weight', '600')
      .style('pointer-events', 'none')
      .style('text-transform', 'uppercase');

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    function dragstarted(event: any) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      event.subject.fx = event.subject.x;
      event.subject.fy = event.subject.y;
    }
    function dragged(event: any) {
      event.subject.fx = event.x;
      event.subject.fy = event.y;
    }
    function dragended(event: any) {
      if (!event.active) simulation.alphaTarget(0);
      event.subject.fx = null;
      event.subject.fy = null;
    }

  }, [graphData]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-3">
            <Share2 className="text-indigo-500" />
            Dependency Network Graph
          </h2>
          <p className="text-slate-400">Tracing relationships from Central IQ to Suppliers and Ingredients</p>
        </div>
        <div className="flex gap-4">
           <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-widest">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div> Low Risk
           </div>
           <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-widest">
              <div className="w-2 h-2 rounded-full bg-amber-500"></div> Warning
           </div>
           <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold uppercase tracking-widest">
              <div className="w-2 h-2 rounded-full bg-red-500"></div> Critical
           </div>
        </div>
      </div>

      <div className="glass p-6 rounded-3xl border border-slate-800 h-[650px] relative overflow-hidden bg-slate-900/40">
        {history.length > 0 ? (
          <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing"></svg>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-700 italic">
            <RefreshCw size={48} className="mb-4 opacity-20" />
            No entities detected in the supply chain yet.<br/>
            Process a certificate to build the network.
          </div>
        )}
      </div>
    </div>
  );
};

export default RiskGraph;
