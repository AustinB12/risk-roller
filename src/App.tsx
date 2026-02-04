import './index.css';
import React, { useState, useEffect, useRef } from 'react';
import Loader from './loader/loader';
import { DiceEngine } from './DiceEngine';

interface DiceGroupProps {
  type: 'attack' | 'defend';
  label: string;
  icon: string;
  value: number;
  onChange: (value: number) => void;
  options: number[];
}

function DiceGroup({
  type,
  label,
  icon,
  value,
  onChange,
  options,
}: DiceGroupProps) {
  return (
    <div className={`dice-group ${type}`}>
      <span>
        {icon} {label}:
      </span>
      <div className='dice-radio-group'>
        {options.map((num) => (
          <React.Fragment key={num}>
            <input
              type='radio'
              name={`${type}-dice`}
              id={`${type}-${num}`}
              value={num}
              checked={value === num}
              onChange={() => onChange(num)}
            />
            <label htmlFor={`${type}-${num}`}>{num}</label>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

interface ResultDisplayProps {
  attackResult: number[];
  defendResult: number[];
  rolling: boolean;
}

function ResultDisplay({
  attackResult,
  defendResult,
  rolling,
}: ResultDisplayProps) {
  const matchups = Math.min(attackResult.length, defendResult.length);
  let attack_losses = 0;
  let defend_losses = 0;
  for (let i = 0; i < matchups; i++) {
    const attackValue = attackResult[i];
    const defendValue = defendResult[i];
    if (
      attackValue !== undefined &&
      defendValue !== undefined &&
      attackValue > defendValue
    ) {
      defend_losses++;
    } else {
      attack_losses++;
    }
  }
  return (
    <div className='result'>
      {!rolling && attackResult.length === 0 && 'Roll the dice!'}
      {rolling && <Loader />}
      {!rolling && attackResult.length > 0 && (
        <div className='attack-result dice-results'>
          {attackResult.map((value, index) => {
            const is_winner = value > (defendResult[index] || 7);
            const is_unused = index >= defendResult.length;
            return (
              <span
                className={
                  is_winner ? 'winner' : is_unused ? 'unused' : 'loser'
                }
                key={index}
              >
                {value}
              </span>
            );
          })}
        </div>
      )}
      {!rolling && defendResult.length > 0 && (
        <div className='defend-result dice-results'>
          {defendResult.map((value, index) => {
            const is_winner = value >= (attackResult[index] || 7);
            const is_unused = index >= attackResult.length;
            return (
              <span
                className={
                  is_winner ? 'winner' : is_unused ? 'unused' : 'loser'
                }
                key={index}
              >
                {value}
              </span>
            );
          })}
        </div>
      )}
      {attack_losses > 0 && <span>{`Attack: -${attack_losses} units`}</span>}
      {defend_losses > 0 && <span>{`Defense: -${defend_losses} units`}</span>}
    </div>
  );
}

function App() {
  const [attackCount, setAttackCount] = useState(3);
  const [defendCount, setDefendCount] = useState(2);
  const [attackResult, setAttackResult] = useState<number[]>([]);
  const [defendResult, setDefendResult] = useState<number[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const engineRef = useRef<DiceEngine | null>(null);

  useEffect(() => {
    const container = document.getElementById('canvas-container');
    if (container && !engineRef.current) {
      engineRef.current = new DiceEngine(container);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleRoll = () => {
    if (!engineRef.current || isRolling) return;

    setIsRolling(true);
    setAttackResult([]);
    setDefendResult([]);

    engineRef.current.rollDice(
      attackCount,
      defendCount,
      (attackValues, defendValues) => {
        setAttackResult(attackValues);
        setDefendResult(defendValues);
        setIsRolling(false);
      },
    );
  };

  return (
    <>
      <div className='instructions'>
        Click and drag to rotate view • Scroll to zoom
      </div>
      <div className='ui'>
        <ResultDisplay
          attackResult={attackResult}
          defendResult={defendResult}
          rolling={isRolling}
        />
        <div className='dice-controls'>
          <DiceGroup
            type='attack'
            label='Attack'
            icon='⚔️'
            value={attackCount}
            onChange={setAttackCount}
            options={[1, 2, 3]}
          />
          <DiceGroup
            type='defend'
            label='Defend'
            icon='🛡️'
            value={defendCount}
            onChange={setDefendCount}
            options={[1, 2]}
          />
        </div>
        <button
          className='roll-button'
          onClick={handleRoll}
          disabled={isRolling}
        >
          🎲 Roll Dice
        </button>
      </div>
    </>
  );
}

export default App;
