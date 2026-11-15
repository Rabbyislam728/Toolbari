'use client';

import React, { useState, useMemo } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ArrowRightLeft, Copy, Check, RotateCcw, Scale, Ruler, Thermometer, Box, Gauge, HardDrive, Compass } from 'lucide-react';

interface UnitConverterProps {
  tool: ToolDefinition;
}

type UnitCategoryKey =
  | 'length'
  | 'weight'
  | 'temperature'
  | 'area'
  | 'volume'
  | 'speed'
  | 'digital';

interface UnitDef {
  id: string;
  name: string;
  symbol: string;
  // ratio to base unit (for non-temperature)
  factor?: number;
}

interface CategoryConfig {
  name: string;
  icon: React.ReactNode;
  defaultFrom: string;
  defaultTo: string;
  units: UnitDef[];
}

const CATEGORIES: Record<UnitCategoryKey, CategoryConfig> = {
  length: {
    name: 'Length',
    icon: <Ruler size={18} />,
    defaultFrom: 'm',
    defaultTo: 'ft',
    units: [
      { id: 'mm', name: 'Millimeter', symbol: 'mm', factor: 0.001 },
      { id: 'cm', name: 'Centimeter', symbol: 'cm', factor: 0.01 },
      { id: 'm', name: 'Meter', symbol: 'm', factor: 1 },
      { id: 'km', name: 'Kilometer', symbol: 'km', factor: 1000 },
      { id: 'in', name: 'Inch', symbol: 'in', factor: 0.0254 },
      { id: 'ft', name: 'Foot', symbol: 'ft', factor: 0.3048 },
      { id: 'yd', name: 'Yard', symbol: 'yd', factor: 0.9144 },
      { id: 'mi', name: 'Mile', symbol: 'mi', factor: 1609.344 },
      { id: 'nmi', name: 'Nautical Mile', symbol: 'nmi', factor: 1852 },
    ],
  },
  weight: {
    name: 'Weight & Mass',
    icon: <Scale size={18} />,
    defaultFrom: 'kg',
    defaultTo: 'lb',
    units: [
      { id: 'mg', name: 'Milligram', symbol: 'mg', factor: 0.001 },
      { id: 'g', name: 'Gram', symbol: 'g', factor: 1 },
      { id: 'kg', name: 'Kilogram', symbol: 'kg', factor: 1000 },
      { id: 't', name: 'Metric Tonne', symbol: 't', factor: 1000000 },
      { id: 'oz', name: 'Ounce', symbol: 'oz', factor: 28.349523125 },
      { id: 'lb', name: 'Pound', symbol: 'lb', factor: 453.59237 },
      { id: 'st', name: 'Stone', symbol: 'st', factor: 6350.29318 },
      { id: 'ton', name: 'US Short Ton', symbol: 'ton', factor: 907184.74 },
    ],
  },
  temperature: {
    name: 'Temperature',
    icon: <Thermometer size={18} />,
    defaultFrom: 'c',
    defaultTo: 'f',
    units: [
      { id: 'c', name: 'Celsius', symbol: '°C' },
      { id: 'f', name: 'Fahrenheit', symbol: '°F' },
      { id: 'k', name: 'Kelvin', symbol: 'K' },
      { id: 'r', name: 'Rankine', symbol: '°R' },
    ],
  },
  area: {
    name: 'Area',
    icon: <Box size={18} />,
    defaultFrom: 'm2',
    defaultTo: 'sqft',
    units: [
      { id: 'mm2', name: 'Square Millimeter', symbol: 'mm²', factor: 0.000001 },
      { id: 'cm2', name: 'Square Centimeter', symbol: 'cm²', factor: 0.0001 },
      { id: 'm2', name: 'Square Meter', symbol: 'm²', factor: 1 },
      { id: 'ha', name: 'Hectare', symbol: 'ha', factor: 10000 },
      { id: 'km2', name: 'Square Kilometer', symbol: 'km²', factor: 1000000 },
      { id: 'sqin', name: 'Square Inch', symbol: 'in²', factor: 0.00064516 },
      { id: 'sqft', name: 'Square Foot', symbol: 'ft²', factor: 0.09290304 },
      { id: 'sqyd', name: 'Square Yard', symbol: 'yd²', factor: 0.83612736 },
      { id: 'ac', name: 'Acre', symbol: 'ac', factor: 4046.8564224 },
      { id: 'sqmi', name: 'Square Mile', symbol: 'mi²', factor: 2589988.110336 },
    ],
  },
  volume: {
    name: 'Volume',
    icon: <Compass size={18} />,
    defaultFrom: 'l',
    defaultTo: 'gal',
    units: [
      { id: 'ml', name: 'Milliliter', symbol: 'mL', factor: 0.001 },
      { id: 'l', name: 'Liter', symbol: 'L', factor: 1 },
      { id: 'm3', name: 'Cubic Meter', symbol: 'm³', factor: 1000 },
      { id: 'floz', name: 'Fluid Ounce (US)', symbol: 'fl oz', factor: 0.0295735295625 },
      { id: 'cup', name: 'Cup (US)', symbol: 'cup', factor: 0.2365882365 },
      { id: 'pt', name: 'Pint (US)', symbol: 'pt', factor: 0.473176473 },
      { id: 'qt', name: 'Quart (US)', symbol: 'qt', factor: 0.946352946 },
      { id: 'gal', name: 'Gallon (US)', symbol: 'gal', factor: 3.785411784 },
      { id: 'cuin', name: 'Cubic Inch', symbol: 'in³', factor: 0.016387064 },
      { id: 'cuft', name: 'Cubic Foot', symbol: 'ft³', factor: 28.316846592 },
    ],
  },
  speed: {
    name: 'Speed',
    icon: <Gauge size={18} />,
    defaultFrom: 'kmh',
    defaultTo: 'mph',
    units: [
      { id: 'ms', name: 'Meter per second', symbol: 'm/s', factor: 1 },
      { id: 'kmh', name: 'Kilometer per hour', symbol: 'km/h', factor: 1 / 3.6 },
      { id: 'mph', name: 'Mile per hour', symbol: 'mph', factor: 0.44704 },
      { id: 'kn', name: 'Knot', symbol: 'kn', factor: 0.5144444444444445 },
      { id: 'fts', name: 'Foot per second', symbol: 'ft/s', factor: 0.3048 },
    ],
  },
  digital: {
    name: 'Digital Storage',
    icon: <HardDrive size={18} />,
    defaultFrom: 'mb',
    defaultTo: 'gb',
    units: [
      { id: 'b', name: 'Bit', symbol: 'b', factor: 0.125 },
      { id: 'B', name: 'Byte', symbol: 'B', factor: 1 },
      { id: 'kb', name: 'Kilobyte (KB)', symbol: 'KB', factor: 1000 },
      { id: 'mb', name: 'Megabyte (MB)', symbol: 'MB', factor: 1000000 },
      { id: 'gb', name: 'Gigabyte (GB)', symbol: 'GB', factor: 1000000000 },
      { id: 'tb', name: 'Terabyte (TB)', symbol: 'TB', factor: 1000000000000 },
      { id: 'pb', name: 'Petabyte (PB)', symbol: 'PB', factor: 1000000000000000 },
      { id: 'kib', name: 'Kibibyte (KiB)', symbol: 'KiB', factor: 1024 },
      { id: 'mib', name: 'Mebibyte (MiB)', symbol: 'MiB', factor: 1048576 },
      { id: 'gib', name: 'Gibibyte (GiB)', symbol: 'GiB', factor: 1073741824 },
      { id: 'tib', name: 'Tebibyte (TiB)', symbol: 'TiB', factor: 1099511627776 },
    ],
  },
};

// Temperature conversion helpers
function convertTemperature(value: number, from: string, to: string): number {
  if (from === to) return value;
  // Convert from any to Celsius
  let c = value;
  if (from === 'f') c = (value - 32) * (5 / 9);
  else if (from === 'k') c = value - 273.15;
  else if (from === 'r') c = (value - 491.67) * (5 / 9);

  // Convert Celsius to target
  if (to === 'c') return c;
  if (to === 'f') return c * (9 / 5) + 32;
  if (to === 'k') return c + 273.15;
  if (to === 'r') return (c + 273.15) * (9 / 5);
  return c;
}

// Decimal clean formatting
function formatNumber(num: number): string {
  if (isNaN(num)) return '0';
  if (num === 0) return '0';
  const abs = Math.abs(num);
  if (abs >= 1e12 || (abs < 1e-6 && abs > 0)) {
    return num.toExponential(6).replace(/\.?0+e/, 'e');
  }
  // Max 8 decimal places, strip trailing zeros
  const rounded = parseFloat(num.toFixed(8));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 8 });
}

export function UnitConverter({ tool }: UnitConverterProps) {
  const [categoryKey, setCategoryKey] = useState<UnitCategoryKey>('length');
  const [inputValue, setInputValue] = useState<string>('1');
  const [fromUnit, setFromUnit] = useState<string>(CATEGORIES.length.defaultFrom);
  const [toUnit, setToUnit] = useState<string>(CATEGORIES.length.defaultTo);
  const [copied, setCopied] = useState<boolean>(false);

  const currentCategory = CATEGORIES[categoryKey];

  const handleCategoryChange = (key: UnitCategoryKey) => {
    setCategoryKey(key);
    setFromUnit(CATEGORIES[key].defaultFrom);
    setToUnit(CATEGORIES[key].defaultTo);
  };

  const handleSwap = () => {
    const temp = fromUnit;
    setFromUnit(toUnit);
    setToUnit(temp);
  };

  const numericInput = useMemo(() => {
    const val = parseFloat(inputValue);
    return isNaN(val) ? 0 : val;
  }, [inputValue]);

  // Conversion result calculation
  const resultValue = useMemo(() => {
    if (categoryKey === 'temperature') {
      return convertTemperature(numericInput, fromUnit, toUnit);
    }
    const fromDef = currentCategory.units.find((u) => u.id === fromUnit);
    const toDef = currentCategory.units.find((u) => u.id === toUnit);
    if (!fromDef?.factor || !toDef?.factor) return 0;
    const baseValue = numericInput * fromDef.factor;
    return baseValue / toDef.factor;
  }, [categoryKey, numericInput, fromUnit, toUnit, currentCategory]);

  const fromUnitObj = currentCategory.units.find((u) => u.id === fromUnit);
  const toUnitObj = currentCategory.units.find((u) => u.id === toUnit);

  const formattedResult = formatNumber(resultValue);

  const handleCopy = () => {
    const textToCopy = `${formattedResult} ${toUnitObj?.symbol || ''}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setInputValue('1');
    setFromUnit(currentCategory.defaultFrom);
    setToUnit(currentCategory.defaultTo);
  };

  // Reference Grid: value across all other units in active category
  const allUnitsCalculated = useMemo(() => {
    return currentCategory.units.map((unit) => {
      let val = 0;
      if (categoryKey === 'temperature') {
        val = convertTemperature(numericInput, fromUnit, unit.id);
      } else {
        const fromFactor = fromUnitObj?.factor || 1;
        const targetFactor = unit.factor || 1;
        val = (numericInput * fromFactor) / targetFactor;
      }
      return {
        unit,
        formatted: formatNumber(val),
      };
    });
  }, [categoryKey, numericInput, fromUnit, currentCategory, fromUnitObj]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 840, margin: '0 auto', width: '100%' }}>
      {/* Category Tabs */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          paddingBottom: 4,
          scrollbarWidth: 'none',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {(Object.keys(CATEGORIES) as UnitCategoryKey[]).map((key) => {
          const cat = CATEGORIES[key];
          const isActive = key === categoryKey;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleCategoryChange(key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 16px',
                borderRadius: 'var(--radius-sm, 8px)',
                fontSize: 13,
                fontWeight: 600,
                border: '1px solid',
                borderColor: isActive ? 'var(--color-accent)' : 'var(--color-border)',
                backgroundColor: isActive ? 'var(--color-accent)' : 'var(--color-bg-card)',
                color: isActive ? 'var(--color-on-accent, #111111)' : 'var(--color-text)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease',
              }}
            >
              {cat.icon}
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Main Interactive Conversion Card */}
      <div
        className="card"
        style={{
          padding: 'clamp(16px, 4vw, 28px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          backgroundColor: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        {/* Converter Input Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
            gap: 16,
            alignItems: 'flex-end',
          }}
        >
          {/* FROM SECTION */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
              From:
            </label>
            <input
              type="number"
              step="any"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Enter value"
              className="input"
              style={{
                fontSize: 18,
                fontWeight: 600,
                padding: '12px 14px',
                width: '100%',
                borderRadius: 'var(--radius-sm)',
              }}
            />
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value)}
              className="input"
              style={{
                padding: '10px 14px',
                fontSize: 14,
                fontWeight: 500,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
              }}
            >
              {currentCategory.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.symbol})
                </option>
              ))}
            </select>
          </div>

          {/* SWAP BUTTON */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingBottom: 4,
            }}
          >
            <button
              type="button"
              onClick={handleSwap}
              title="Swap units"
              className="btn btn-ghost"
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-bg-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <ArrowRightLeft size={18} color="var(--color-accent)" />
            </button>
          </div>

          {/* TO SECTION */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
              To:
            </label>
            <div
              style={{
                padding: '12px 14px',
                fontSize: 18,
                fontWeight: 700,
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--color-accent)',
                overflowX: 'auto',
                whiteSpace: 'nowrap',
              }}
            >
              {formattedResult}
            </div>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value)}
              className="input"
              style={{
                padding: '10px 14px',
                fontSize: 14,
                fontWeight: 500,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
              }}
            >
              {currentCategory.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            borderTop: '1px solid var(--color-border)',
            paddingTop: 18,
          }}
        >
          <div style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
            Formula: 1 {fromUnitObj?.symbol} ={' '}
            {formatNumber(
              categoryKey === 'temperature'
                ? convertTemperature(1, fromUnit, toUnit)
                : ((fromUnitObj?.factor || 1) / (toUnitObj?.factor || 1))
            )}{' '}
            {toUnitObj?.symbol}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: 'auto' }}>
            <button
              type="button"
              onClick={handleReset}
              className="btn btn-ghost"
              style={{ fontSize: 13, padding: '10px 16px', gap: 6, flex: '1 1 auto', justifyContent: 'center' }}
            >
              <RotateCcw size={14} />
              Reset
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="btn btn-primary"
              style={{ fontSize: 13, padding: '10px 20px', gap: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '2 1 auto', whiteSpace: 'nowrap' }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied!' : 'Copy Result'}
            </button>
          </div>
        </div>
      </div>

      {/* Complete Category Reference Grid */}
      <div
        className="card"
        style={{
          padding: 'clamp(16px, 4vw, 24px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          backgroundColor: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
          All {currentCategory.name} Conversions for {inputValue || '1'} {fromUnitObj?.symbol}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
            gap: 10,
          }}
        >
          {allUnitsCalculated.map(({ unit, formatted }) => (
            <div
              key={unit.id}
              onClick={() => setToUnit(unit.id)}
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: unit.id === toUnit ? 'var(--color-accent-light, rgba(217, 67, 15, 0.08))' : 'var(--color-bg-alt)',
                border: `1px solid ${unit.id === toUnit ? 'var(--color-accent)' : 'var(--color-border)'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {unit.name} ({unit.symbol})
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-all' }}>
                {formatted} {unit.symbol}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
