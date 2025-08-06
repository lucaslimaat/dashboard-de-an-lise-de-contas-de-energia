
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { BillData } from '../types';

// Define o formatador no escopo do módulo para reutilização e eficiência.
const kwhFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
});

const formatCurrency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

interface DashboardProps {
  bills: BillData[];
}

const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const discountPercentage = data.discountPercentage || 0;
    const energiaTotal = data.energiaEletricaKWh + data.energiaCompensadaKWh;
    const valorEnergia = energiaTotal * data.precoUnitarioKWh;
    const formatKwhValue = (value: number) => kwhFormatter.format(value);
    
    const discountAmount = valorEnergia * (discountPercentage / 100);
    const valorEnergiaComDesconto = valorEnergia - discountAmount;

    return (
      <div className="p-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg shadow-lg">
        <p className="font-bold text-slate-800 dark:text-slate-200">{label}</p>
        <p className="text-sm text-blue-500">{`Valor Total: ${formatCurrency(data.valorTotal)}`}</p>
        <p className="text-sm text-teal-500">{`Valor da Energia: ${formatCurrency(valorEnergia)}`}</p>
        {discountPercentage > 0 && (
            <p className="text-sm text-emerald-500">{`Energia c/ Desc. (${discountPercentage}%): ${formatCurrency(valorEnergiaComDesconto)}`}</p>
        )}
        <p className="text-sm text-green-500">{`Consumo: ${formatKwhValue(data.energiaEletricaKWh)} kWh`}</p>
        <p className="text-sm text-amber-500">{`Compensado: ${formatKwhValue(data.energiaCompensadaKWh)} kWh`}</p>
        <p className="text-sm text-purple-500">{`Energia Total: ${formatKwhValue(energiaTotal)} kWh`}</p>
        {data.saldoGeracaoKWh > 0 && <p className="text-sm text-cyan-500">{`Saldo Geração: ${formatKwhValue(data.saldoGeracaoKWh)} kWh`}</p>}
      </div>
    );
  }
  return null;
};

const Dashboard: React.FC<DashboardProps> = ({ bills }) => {
  const successfulBills = bills.filter(b => b.status === 'success' && b.details);

  if (successfulBills.length === 0) {
    return (
      <div className="text-center py-10 px-4">
        <h2 className="text-xl font-semibold text-slate-700 dark:text-slate-300">Visão Geral da Análise</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-2">Envie suas contas de energia para começar a análise.</p>
      </div>
    );
  }

  const chartData = successfulBills.map(b => ({
      ...b.details!,
      discountPercentage: b.discountPercentage || 0,
  })).sort((a,b) => {
    const [aMonth, aYear] = a.mesReferencia.split('/');
    const [bMonth, bYear] = b.mesReferencia.split('/');
    return new Date(`${aYear}-${aMonth}-01`).getTime() - new Date(`${bYear}-${bMonth}-01`).getTime();
  });
  
  const latestBill = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const currentGenerationBalance = latestBill?.saldoGeracaoKWh || 0;

  const totalCost = successfulBills.reduce((acc, b) => acc + (b.details?.valorTotal || 0), 0);
  const totalConsumption = successfulBills.reduce((acc, b) => acc + (b.details?.energiaEletricaKWh || 0), 0);
  const totalCompensated = successfulBills.reduce((acc, b) => acc + (b.details?.energiaCompensadaKWh || 0), 0);
  const totalEnergy = totalConsumption + totalCompensated;
  
  const totalDiscount = successfulBills.reduce((acc, b) => {
    if (!b.details) return acc;
    const { details, discountPercentage = 0 } = b;
    const energiaTotal = details.energiaEletricaKWh + details.energiaCompensadaKWh;
    const valorEnergia = energiaTotal * details.precoUnitarioKWh;
    const discountAmount = valorEnergia * (discountPercentage / 100);
    return acc + discountAmount;
  }, 0);

  const totalCostWithDiscount = totalCost - totalDiscount;
  const hasAnyDiscount = successfulBills.some(b => (b.discountPercentage || 0) > 0);

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md">
      <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-6">Visão Geral da Análise</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-slate-100 dark:bg-slate-700 p-6 rounded-lg text-center">
          <h3 className="text-base font-medium text-slate-500 dark:text-slate-400">Custo Total</h3>
          <p className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-2">{formatCurrency(totalCost)}</p>
        </div>
        
        <div className="bg-slate-100 dark:bg-slate-700 p-6 rounded-lg text-center">
          <h3 className="text-base font-medium text-slate-500 dark:text-slate-400">Saldo Geração Atual</h3>
          <p className="text-3xl font-bold text-cyan-600 dark:text-cyan-400 mt-2">{kwhFormatter.format(currentGenerationBalance)} kWh</p>
        </div>
        
        <div className="bg-slate-100 dark:bg-slate-700 p-6 rounded-lg md:col-span-2 lg:col-span-2">
            <h3 className="text-base font-medium text-slate-500 dark:text-slate-400 mb-3 text-center">Balanço Energético Total</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center mt-4">
                <div>
                    <h4 className="text-sm font-medium text-slate-600 dark:text-slate-300">Consumido (Rede)</h4>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">{kwhFormatter.format(totalConsumption)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">kWh</p>
                </div>
                <div>
                    <h4 className="text-sm font-medium text-slate-600 dark:text-slate-300">Gerado (Compensado)</h4>
                    <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{kwhFormatter.format(totalCompensated)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">kWh</p>
                </div>
                <div>
                    <h4 className="text-sm font-medium text-slate-600 dark:text-slate-300">Total Movimentado</h4>
                    <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{kwhFormatter.format(totalEnergy)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">kWh</p>
                </div>
            </div>
        </div>
      </div>

      {hasAnyDiscount && (
        <div className="mb-8 pt-6 border-t border-slate-200 dark:border-slate-700">
          <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-300 mb-4">Resumo com Desconto</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-center">
            <div className="bg-emerald-50 dark:bg-emerald-900/50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">Economia Total (Desconto)</h3>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(totalDiscount)}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/50 p-4 rounded-lg">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">Custo Total Faturas (c/ Desconto)</h3>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{formatCurrency(totalCostWithDiscount)}</p>
            </div>
          </div>
        </div>
      )}

      <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-300 mb-4">Histórico de Consumo e Custo</h3>
      <div className="w-full h-80">
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
            <XAxis dataKey="mesReferencia" tick={{ fill: 'currentColor' }} className="text-xs text-slate-600 dark:text-slate-400" />
            <YAxis yAxisId="left" orientation="left" stroke="#3b82f6" tick={{ fill: 'currentColor' }} className="text-xs text-slate-600 dark:text-slate-400" />
            <YAxis yAxisId="right" orientation="right" stroke="#16a34a" tick={{ fill: 'currentColor' }} className="text-xs text-slate-600 dark:text-slate-400" />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{fontSize: "14px"}} />
            <Bar yAxisId="left" dataKey="valorTotal" name="Valor (R$)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="right" dataKey="energiaEletricaKWh" name="Consumo (kWh)" fill="#16a34a" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default Dashboard;
