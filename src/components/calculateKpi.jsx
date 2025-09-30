import { TrendingUp, DollarSign, Package, Users, X } from 'lucide-react';

const COL = {
  id:     'customer_id',
  name:   'customer_name', 
  date:   'visit_date',
  value:  'order_value',
  cogs:   'cogs',
  start:  'inventory_start',
  end:    'inventory_end'
};

export const kpiOptions = [
  { id: 'conversion', label: 'Conversion Rate', description: '(Purchases ÷ Total Visits) × 100' },
  { id: 'aov',        label: 'Average Order Value', description: 'Total Revenue ÷ Purchase Count' },
  { id: 'cltv',       label: 'Customer Lifetime Value', description: 'Per-customer AOV × Frequency × 12' },
  { id: 'inventory',  label: 'Inventory Turnover', description: 'Total COGS ÷ Average Inventory' },
  { id: 'churn',      label: 'Churn Rate', description: 'Customers lost in latest month' }
];

export const calculateKPIs = (rows, sel) => {
  const r = {}; 
  if (!rows?.length) return r;

  // Basic counts
  const totalVisits = rows.length;  // each row = one visit/interaction
  const purchases = rows.filter(v => (+v[COL.value] || 0) > 0);
  const purchaseCount = purchases.length;

  if (sel.includes('conversion')) {
    const value = totalVisits ? (purchaseCount / totalVisits) * 100 : 0;
    r.conversion = { 
      label: 'Conversion Rate', 
      value: value.toFixed(2), 
      unit: '%', 
      icon: TrendingUp, 
      color: 'text-blue-600' 
    };
  }

  if (sel.includes('aov')) {
    const totalRevenue = purchases.reduce((s, v) => s + (+v[COL.value] || 0), 0);
    const value = purchaseCount ? totalRevenue / purchaseCount : 0;
    r.aov = { 
      label: 'Average Order Value', 
      value: value.toFixed(2), 
      unit: '$', 
      icon: DollarSign, 
      color: 'text-green-600' 
    };
  }

  if (sel.includes('cltv')) {
    // Group by customer to calculate individual CLTVs
    const byCustomer = {};
    rows.forEach(v => {
      const id = v[COL.id];
      byCustomer[id] ??= { name: v[COL.name], purchases: 0, revenue: 0 };
      if (+v[COL.value] > 0) {
        byCustomer[id].purchases += 1;
        byCustomer[id].revenue += +v[COL.value];
      }
    });

    const customerCLTVs = Object.values(byCustomer).map(c => {
      const aov = c.purchases ? c.revenue / c.purchases : 0;
      const frequency = c.purchases; // purchases per customer
      return aov * frequency * 12; // annualized
    });

    const avgCLTV = customerCLTVs.length ? 
      customerCLTVs.reduce((s, v) => s + v, 0) / customerCLTVs.length : 0;

    r.cltv = { 
      label: 'Customer Lifetime Value', 
      value: avgCLTV.toFixed(2), 
      unit: '$', 
      icon: Users, 
      color: 'text-purple-600' 
    };
  }

  if (sel.includes('inventory')) {
    const totalCOGS = rows.reduce((s, v) => s + (+v[COL.cogs] || 0), 0);
    const totalStart = rows.reduce((s, v) => s + (+v[COL.start] || 0), 0);
    const totalEnd = rows.reduce((s, v) => s + (+v[COL.end] || 0), 0);
    const avgInventory = (totalStart + totalEnd) / 2;
    const value = avgInventory ? totalCOGS / avgInventory : 0;
    
    r.inventory = { 
      label: 'Inventory Turnover', 
      value: value.toFixed(2), 
      unit: 'x', 
      icon: Package, 
      color: 'text-orange-600' 
    };
  }

  if (sel.includes('churn')) {
    // Group by month from visit_date
    const byMonth = {};
    rows.forEach(v => {
      const date = v[COL.date];
      const month = date ? date.substring(0, 7) : '2025-01'; // YYYY-MM
      byMonth[month] ??= new Set();
      byMonth[month].add(v[COL.id]);
    });

    const months = Object.keys(byMonth).sort();
    if (months.length >= 2) {
      const prevMonth = months[months.length - 2];
      const currMonth = months[months.length - 1];
      const prevCustomers = byMonth[prevMonth];
      const currCustomers = byMonth[currMonth];
      
      const churned = [...prevCustomers].filter(id => !currCustomers.has(id));
      const churnRate = prevCustomers.size ? (churned.length / prevCustomers.size) * 100 : 0;
      
      r.churn = { 
        label: `Churn Rate (${currMonth})`, 
        value: churnRate.toFixed(2), 
        unit: '%', 
        icon: X, 
        color: 'text-red-600' 
      };
    }
  }

  return r;
};

/* Per-customer breakdown for bar charts */
export const perCustomerStats = (rows) => {
  const byId = {};
  rows.forEach(v => {
    const id = v[COL.id];
    byId[id] ??= { name: v[COL.name], purchases: 0, revenue: 0, visits: 0 };
    byId[id].visits += 1;
    if (+v[COL.value] > 0) {
      byId[id].purchases += 1;
      byId[id].revenue += +v[COL.value];
    }
  });

  return Object.entries(byId).map(([id, v]) => {
    const aov = v.purchases ? v.revenue / v.purchases : 0;
    const cltv = aov * v.purchases * 12;
    return { id, name: v.name, cltv, aov, visits: v.visits, purchases: v.purchases };
  });
};
