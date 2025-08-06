import React, { useState, useEffect } from 'react';
import { BillData, BillDetails, ProcessingStatus } from '../types';
import { CheckCircleIcon, ExclamationCircleIcon, FileIcon, BatteryIcon, PercentageIcon, TrashIcon, PencilIcon } from './Icons';
import Spinner from './Spinner';

interface BillDetailsCardProps {
  bill: BillData;
  onDiscountChange: (billId: string, value: number) => void;
  onDelete: (billId: string) => void;
  onUpdate: (billId: string, details: BillDetails) => Promise<void>;
}

const formatCurrency = (value?: number, options: Intl.NumberFormatOptions = {}) => {
  if (value === undefined) return 'N/A';
  const defaultOptions = {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  };
  return `R$ ${value.toLocaleString('pt-BR', { ...defaultOptions, ...options })}`;
};

const formatKWh = (value?: number) => {
    if (value === undefined) return 'N/A';
    const formatter = new Intl.NumberFormat('pt-BR', {
        maximumFractionDigits: 2
    });
    return `${formatter.format(value)} kWh`;
}

const StatusIndicator: React.FC<{ status: ProcessingStatus }> = ({ status }) => {
  switch (status) {
    case ProcessingStatus.PROCESSING:
      return <div className="flex items-center text-xs text-blue-500"><Spinner className="w-4 h-4 mr-1"/> Processando...</div>;
    case ProcessingStatus.SUCCESS:
      return <div className="flex items-center text-xs text-green-500"><CheckCircleIcon className="w-4 h-4 mr-1"/> Sucesso</div>;
    case ProcessingStatus.ERROR:
      return <div className="flex items-center text-xs text-red-500"><ExclamationCircleIcon className="w-4 h-4 mr-1"/> Erro</div>;
  }
};

const FormField: React.FC<{ label: string; name: keyof BillDetails; value: string | number; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; type?: string; step?: string;}> = 
({ label, name, value, onChange, type = 'text', step = 'any' }) => (
    <div>
        <label htmlFor={`${name}-${label}`} className="block text-sm font-medium text-slate-500 dark:text-slate-400">{label}</label>
        <input
            id={`${name}-${label}`}
            name={name}
            type={type}
            step={step}
            value={value}
            onChange={onChange}
            className="mt-1 block w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        />
    </div>
);

const BillDetailsCard: React.FC<BillDetailsCardProps> = ({ bill, onDiscountChange, onDelete, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<BillDetails | undefined>(bill.details);

  useEffect(() => {
    setFormData(bill.details);
  }, [bill.details]);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    if (!formData) return;
    
    setFormData(prev => ({
        ...prev!,
        [name]: type === 'number' ? parseFloat(value) || 0 : value,
    }));
  };

  const handleSave = async () => {
    if (!formData) return;
    await onUpdate(bill.id, formData);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData(bill.details); // Reset changes
  };
  
  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-md overflow-hidden flex flex-col">
      <div className="p-6 flex-grow">
        <div className="flex justify-between items-start">
          <div className="flex items-center min-w-0">
            <FileIcon className="w-6 h-6 text-indigo-500 mr-3 flex-shrink-0" />
            <p className="text-base font-medium text-slate-700 dark:text-slate-300 truncate" title={bill.fileName}>
              {bill.fileName}
            </p>
          </div>
          <StatusIndicator status={bill.status} />
        </div>

        {bill.status === ProcessingStatus.PROCESSING && (
          <div className="mt-4 h-64 flex items-center justify-center">
             <div className="text-center">
                <Spinner className="w-8 h-8 text-indigo-500 mx-auto" />
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Analisando fatura...</p>
             </div>
          </div>
        )}

        {bill.status === ProcessingStatus.ERROR && (
          <div className="mt-4 h-64 flex items-center justify-center bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
            <p className="text-sm text-center text-red-600 dark:text-red-400">{bill.error || "Não foi possível processar esta fatura."}</p>
          </div>
        )}

        {bill.status === ProcessingStatus.SUCCESS && formData && (
          isEditing ? (
            <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2"><FormField label="Nome do Cliente" name="nomeCliente" value={formData.nomeCliente} onChange={handleFormChange} /></div>
                    <div className="md:col-span-2"><FormField label="Endereço" name="endereco" value={formData.endereco} onChange={handleFormChange} /></div>
                    <FormField label="Nº da Instalação" name="numeroInstalacao" value={formData.numeroInstalacao} onChange={handleFormChange} />
                    <FormField label="Mês de Referência" name="mesReferencia" value={formData.mesReferencia} onChange={handleFormChange} />
                </div>
                 <hr className="border-slate-200 dark:border-slate-700" />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <FormField label="Energia Elétrica (kWh)" name="energiaEletricaKWh" value={formData.energiaEletricaKWh} onChange={handleFormChange} type="number" />
                    <FormField label="Energia Compensada (kWh)" name="energiaCompensadaKWh" value={formData.energiaCompensadaKWh} onChange={handleFormChange} type="number" />
                    <FormField label="Saldo Geração (kWh)" name="saldoGeracaoKWh" value={formData.saldoGeracaoKWh} onChange={handleFormChange} type="number" />
                    <FormField label="Preço Unitário (R$)" name="precoUnitarioKWh" value={formData.precoUnitarioKWh} onChange={handleFormChange} type="number" step="0.00001" />
                    <div className="col-span-2"><FormField label="Valor Total (R$)" name="valorTotal" value={formData.valorTotal} onChange={handleFormChange} type="number" /></div>
                </div>
            </div>
          ) : (
            (() => {
              const discountPercentage = bill.discountPercentage || 0;
              const energiaTotal = formData.energiaEletricaKWh + formData.energiaCompensadaKWh;
              const valorEnergia = energiaTotal * formData.precoUnitarioKWh;
              const discountAmount = valorEnergia * (discountPercentage / 100);
              const valorEnergiaComDesconto = valorEnergia - discountAmount;

              const handleDiscountInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
                const value = e.target.value;
                const parsedValue = value === '' ? 0 : parseFloat(value);
                if (!isNaN(parsedValue)) {
                  onDiscountChange(bill.id, parsedValue);
                }
              };

              return (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                      <div className="col-span-3 sm:col-span-1">
                          <p className="text-sm text-slate-500 dark:text-slate-400">Cliente</p>
                          <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{formData.nomeCliente}</p>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                          <p className="text-sm text-slate-500 dark:text-slate-400">Mês/Ano</p>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{formData.mesReferencia}</p>
                      </div>
                       <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Instalação</p>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{formData.numeroInstalacao}</p>
                        </div>
                  </div>
          
                  <hr className="border-slate-200 dark:border-slate-700" />
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Consumo</p>
                        <p className="font-semibold text-green-600 dark:text-green-400">{formatKWh(formData.energiaEletricaKWh)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Compensada</p>
                        <p className="font-semibold text-amber-600 dark:text-amber-400">{formatKWh(formData.energiaCompensadaKWh)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Energia Total</p>
                        <p className="font-semibold text-purple-600 dark:text-purple-400">{formatKWh(energiaTotal)}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <BatteryIcon className="w-5 h-5 text-cyan-500 flex-shrink-0" />
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">Saldo Geração</p>
                            <p className="font-semibold text-cyan-600 dark:text-cyan-400">{formatKWh(formData.saldoGeracaoKWh)}</p>
                        </div>
                      </div>
                  </div>
                  
                  <hr className="border-slate-200 dark:border-slate-700" />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Preço Unitário</p>
                      <p className="font-semibold text-slate-700 dark:text-slate-300">{formatCurrency(formData.precoUnitarioKWh, { minimumFractionDigits: 2, maximumFractionDigits: 5 })}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Valor Energia</p>
                      <p className="font-semibold text-teal-600 dark:text-teal-400">{formatCurrency(valorEnergia)}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Valor Total Fatura</p>
                      <p className="font-bold text-lg text-blue-600 dark:text-blue-400">{formatCurrency(formData.valorTotal)}</p>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                      <div className="sm:col-span-1">
                        <label htmlFor={`discount-${bill.id}`} className="block text-sm font-medium text-slate-600 dark:text-slate-300">
                          Desconto (%)
                        </label>
                        <div className="relative mt-1">
                          <input
                            id={`discount-${bill.id}`}
                            type="number"
                            value={discountPercentage === 0 ? '' : discountPercentage}
                            onChange={handleDiscountInputChange}
                            placeholder="0"
                            min="0"
                            max="100"
                            step="0.01"
                            className="w-full pl-3 pr-8 py-2 border border-slate-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            aria-label="Porcentagem de desconto para esta fatura"
                          />
                          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                            <PercentageIcon className="h-5 w-5 text-slate-400" />
                          </div>
                        </div>
                      </div>
                      {discountPercentage > 0 ? (
                        <>
                          <div className="sm:text-center">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Economia</p>
                            <p className="font-semibold text-emerald-500 dark:text-emerald-400">{formatCurrency(discountAmount)}</p>
                          </div>
                          <div className="sm:text-center">
                            <p className="text-sm text-slate-500 dark:text-slate-400">Energia c/ Desc.</p>
                            <p className="font-semibold text-emerald-500 dark:text-emerald-400">{formatCurrency(valorEnergiaComDesconto)}</p>
                          </div>
                        </>
                      ) : (
                        <div className="sm:col-span-2">
                          <p className="text-sm text-slate-500 dark:text-slate-400">Insira um valor de desconto para ver a economia.</p>
                        </div>
                      )}
                    </div>
                  </div>

                </div>
              )
            })()
          )
        )}
      </div>
      {bill.status === ProcessingStatus.SUCCESS && (
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700">
            <div className="flex justify-end space-x-3">
                {isEditing ? (
                  <>
                      <button
                        onClick={handleCancel}
                        className="flex items-center justify-center px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-500 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-600 transition-colors"
                      >
                          Cancelar
                      </button>
                      <button
                        onClick={handleSave}
                        className="flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500 transition-colors"
                      >
                          Salvar Alterações
                      </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setIsEditing(true)}
                      aria-label={`Editar fatura ${bill.fileName}`}
                      className="flex items-center justify-center px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-100 border border-transparent rounded-md hover:bg-indigo-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500 dark:bg-indigo-900/50 dark:text-indigo-300 dark:hover:bg-indigo-900 transition-colors"
                    >
                        <PencilIcon className="w-5 h-5 mr-2" />
                        Editar
                    </button>
                    <button
                      onClick={() => onDelete(bill.id)}
                      aria-label={`Excluir fatura ${bill.fileName}`}
                      className="flex items-center justify-center px-4 py-2 text-sm font-medium text-red-700 bg-red-100 border border-transparent rounded-md hover:bg-red-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-red-500 dark:bg-red-900/50 dark:text-red-300 dark:hover:bg-red-900 transition-colors"
                    >
                        <TrashIcon className="w-5 h-5 mr-2" />
                        Excluir
                    </button>
                  </>
                )}
            </div>
        </div>
      )}
    </div>
  );
};

export default BillDetailsCard;