import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Upload, FileText, Info } from 'lucide-react';
import Papa from 'papaparse';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, Cell } from 'recharts';
import { calculateKPIs, kpiOptions, perCustomerStats } from './calculateKpi';

const KPIDashboard = () => {
  const [data, setData] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [status, setStatus] = useState('');
  const [file, setFile] = useState('');
  const [chartView, setChartView] = useState('cltv');

  const load = e => {
    const f = e.target.files[0];
    if (!f) return;
    setFile(f.name);
    setStatus('Processing…');
    Papa.parse(f, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: ({ data, errors }) => errors.length
        ? setStatus('Parse error')
        : (setData(data), setChosen(kpiOptions.map(k => k.id)), setStatus(`Loaded ${data.length} rows`))
    });
  };

  const toggle = id => setChosen(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const kpis = useMemo(() => data ? calculateKPIs(data, chosen) : {}, [data, chosen]);

  /* Churn analysis table data */
  const churnAnalysis = useMemo(() => {
    if (!data || !chosen.includes('churn')) return [];
    
    const byMonth = {};
    data.forEach(r => {
      const month = r.visit_date ? r.visit_date.substring(0, 7) : '2025-01';
      byMonth[month] ??= new Set();
      byMonth[month].add(r.customer_id);
    });

    const months = Object.keys(byMonth).sort();
    const analysis = [];
    let previousCustomers = new Set();
    
    months.forEach((month, index) => {
      const currentCustomers = byMonth[month];
      
      if (index === 0) {
        // First month - all are new
        analysis.push({
          month,
          previousCustomers: 0,
          newCustomers: currentCustomers.size,
          churned: 0,
          retained: 0,
          totalCurrent: currentCustomers.size,
          churnRate: '0.00%',
          retentionRate: '100.00%'
        });
      } else {
        const retained = [...previousCustomers].filter(id => currentCustomers.has(id));
        const newCustomers = [...currentCustomers].filter(id => !previousCustomers.has(id));
        const churned = [...previousCustomers].filter(id => !currentCustomers.has(id));
        
        const churnRate = previousCustomers.size ? (churned.length / previousCustomers.size) * 100 : 0;
        const retentionRate = previousCustomers.size ? (retained.length / previousCustomers.size) * 100 : 0;
        
        analysis.push({
          month,
          previousCustomers: previousCustomers.size,
          newCustomers: newCustomers.length,
          churned: churned.length,
          retained: retained.length,
          totalCurrent: currentCustomers.size,
          churnRate: `${churnRate.toFixed(2)}%`,
          retentionRate: `${retentionRate.toFixed(2)}%`
        });
      }
      
      previousCustomers = new Set([...currentCustomers]);
    });
    
    return analysis;
  }, [data, chosen]);

  /* customer bars for both CLTV and AOV - now controlled by chartView state */
  const customerBars = useMemo(() => {
    if (!data) return [];
    const customerData = perCustomerStats(data);
    
    if (chartView === 'cltv') {
      return customerData
        .sort((a, b) => b.cltv - a.cltv)
        .slice(0, 15)
        .map(v => ({ 
          label: `${v.name} (#${v.id})`, 
          value: +v.cltv.toFixed(2),
          type: 'CLTV'
        }));
    } else {
      return customerData
        .filter(v => v.aov > 0)
        .sort((a, b) => b.aov - a.aov)
        .slice(0, 15)
        .map(v => ({ 
          label: `${v.name} (#${v.id})`, 
          value: +v.aov.toFixed(2),
          type: 'AOV'
        }));
    }
  }, [data, chartView]);

  // Show chart when either CLTV or AOV is selected
  const showCustomerChart = (chosen.includes('cltv') || chosen.includes('aov')) && customerBars.length > 0;

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold mb-8">KPI Dashboard</h1>

        {/* Upload */}
        <Card className="mb-8">
          <CardHeader><CardTitle>Upload CSV</CardTitle></CardHeader>
          <CardContent>
            <div className="flex space-x-4 items-center">
              <label className="cursor-pointer">
                <input type="file" accept=".csv" onChange={load} className="hidden" />
                <Button variant="outline" asChild><span><Upload className="w-4 h-4 mr-2" />Choose File</span></Button>
              </label>
              {file && <div className="flex items-center text-sm text-gray-600"><FileText className="w-4 h-4 mr-2"/>{file}</div>}
              <Tooltip>
                <TooltipTrigger asChild><Info className="w-4 h-4 text-gray-500" /></TooltipTrigger>
                <TooltipContent className="text-xs">Headers: customer_id, customer_name, visit_date, order_value, cogs, inventory_start, inventory_end</TooltipContent>
              </Tooltip>
            </div>
            {status && <Alert className="mt-4"><AlertDescription>{status}</AlertDescription></Alert>}
          </CardContent>
        </Card>

        {/* KPI selector */}
        {data && (
          <Card className="mb-8">
            <CardHeader><CardTitle>Select KPIs</CardTitle></CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-4">
                {kpiOptions.map(o => (
                  <div key={o.id} className="flex space-x-3">
                    <Checkbox id={o.id} checked={chosen.includes(o.id)} onCheckedChange={() => toggle(o.id)} />
                    <label htmlFor={o.id} className="text-sm cursor-pointer">
                      {o.label}<br/><span className="text-xs text-gray-500">{o.description}</span>
                    </label>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* KPI cards */}
        {!!Object.keys(kpis).length && (
          <div className="grid lg:grid-cols-4 md:grid-cols-2 gap-6 mb-8">
            {Object.entries(kpis).map(([k,v])=>{
              const Icon=v.icon;
              return (
                <Card key={k}>
                  <CardHeader className="pb-3">
                    <CardDescription className="flex justify-between">
                      <span>{v.label}</span>
                      <Icon className={`w-4 h-4 ${v.color}`}/>
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {v.unit==='$'?v.unit:''}{v.value}{v.unit!=='$'?v.unit:''}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Customer bar chart with toggle switch */}
        {showCustomerChart && (
          <Card className="mb-8">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Top Customers by {chartView === 'cltv' ? 'CLTV' : 'AOV'}</CardTitle>
                  <CardDescription>Descending order (highest on the left)</CardDescription>
                </div>
                {/* Toggle Switch */}
                <div className="flex items-center space-x-4">
                  <span className={`text-sm ${chartView === 'cltv' ? 'font-semibold text-purple-600' : 'text-gray-500'}`}>
                    CLTV
                  </span>
                  <button
                    onClick={() => setChartView(chartView === 'cltv' ? 'aov' : 'cltv')}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      chartView === 'cltv' ? 'bg-purple-600' : 'bg-green-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        chartView === 'cltv' ? 'translate-x-1' : 'translate-x-6'
                      }`}
                    />
                  </button>
                  <span className={`text-sm ${chartView === 'aov' ? 'font-semibold text-green-600' : 'text-gray-500'}`}>
                    AOV
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="w-full h-96">
                <ResponsiveContainer>
                  <BarChart data={customerBars} margin={{top:20,right:30,left:20,bottom:80}}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="label" 
                      angle={-45} 
                      textAnchor="end" 
                      interval={0} 
                      height={90}
                    />
                    <YAxis />
                    <RTooltip 
                      formatter={(value, name, props) => [
                        `$${value}`,
                        props.payload.type
                      ]}
                    />
                    <Bar dataKey="value" fill="#3b82f6">
                      {customerBars.map((_, i) => (
                        <Cell key={i} fill={chartView === 'cltv' ? "#a855f7" : "#22c55e"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Churn Analysis Table */}
        {churnAnalysis.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Customer Churn Analysis</CardTitle>
              <CardDescription>
                Month-by-month breakdown of customer retention and churn
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-200">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-200 px-4 py-2 text-left">Month</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">Previous Customers</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">New Customers</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">Retained</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">Churned</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">Total Current</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">Churn Rate</th>
                      <th className="border border-gray-200 px-4 py-2 text-right">Retention Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {churnAnalysis.map((row, index) => (
                      <tr key={row.month} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-25'}>
                        <td className="border border-gray-200 px-4 py-2 font-medium">{row.month}</td>
                        <td className="border border-gray-200 px-4 py-2 text-right">{row.previousCustomers}</td>
                        <td className="border border-gray-200 px-4 py-2 text-right text-green-600 font-medium">
                          {row.newCustomers}
                        </td>
                        <td className="border border-gray-200 px-4 py-2 text-right text-blue-600">
                          {row.retained}
                        </td>
                        <td className="border border-gray-200 px-4 py-2 text-right text-red-600 font-medium">
                          {row.churned}
                        </td>
                        <td className="border border-gray-200 px-4 py-2 text-right font-medium">
                          {row.totalCurrent}
                        </td>
                        <td className="border border-gray-200 px-4 py-2 text-right text-red-600 font-semibold">
                          {row.churnRate}
                        </td>
                        <td className="border border-gray-200 px-4 py-2 text-right text-green-600 font-semibold">
                          {row.retentionRate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="flex items-center">
                  <div className="w-4 h-4 bg-green-100 border-l-4 border-green-500 mr-2"></div>
                  <span>New Customers</span>
                </div>
                <div className="flex items-center">
                  <div className="w-4 h-4 bg-blue-100 border-l-4 border-blue-500 mr-2"></div>
                  <span>Retained Customers</span>
                </div>
                <div className="flex items-center">
                  <div className="w-4 h-4 bg-red-100 border-l-4 border-red-500 mr-2"></div>
                  <span>Churned Customers</span>
                </div>
                <div className="flex items-center">
                  <div className="w-4 h-4 bg-gray-100 border-l-4 border-gray-500 mr-2"></div>
                  <span>Total Active</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default KPIDashboard;
