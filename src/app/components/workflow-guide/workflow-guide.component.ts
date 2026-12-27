import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ArrowRight, CheckCircle2, LucideAngularModule } from 'lucide-angular';
import type { NavTab } from '../../models/trading.models';

export interface WorkflowStep {
  id: string;
  tabLabel: string;
  title: string;
  summary: string;
  userActions: string[];
  platformOutput: string[];
  destinationLabel: string;
  destinationTab: NavTab;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'step1',
    tabLabel: '01. Connect & Sign In',
    title: 'Authenticate and Choose Replay or Live Quotes',
    summary:
      'Sign in with your database username and password (secured by scrypt hashing and server-verified JWT tokens). The first account becomes Owner and links environment secrets automatically, while standard accounts save their own encrypted Upstox and Telegram credentials or start instantly in Replay Practice Mode.',
    userActions: [
      'Register or sign in with your database username and password.',
      'In Integrations, enter read-only Upstox API credentials & Telegram bot settings—or unlock Replay Practice Mode.',
      'Confirm that Paper Trading: ON is locked across every screen (zero broker order routes exist).',
    ],
    platformOutput: [
      'Credentials encrypted with AES-256-GCM inside Microsoft SQL Server (MSSQL).',
      'Session JWT kept strictly in memory and revoked in the database on sign-out.',
      'Instant switching between live read-only NSE quotes and historical session replays.',
    ],
    destinationLabel: 'Go to Integrations',
    destinationTab: 'integrations',
  },
  {
    id: 'step2',
    tabLabel: '02. Capital & Goals',
    title: 'Customize Capital, Daily Profit Targets & Stock Slots',
    summary:
      'Nothing is locked to fixed amounts—enter your own intraday capital per stock, any custom daily net profit target in INR, MIS leverage (1x–5x), slippage tolerance, and daily max-loss limit.',
    userActions: [
      'Choose how many NSE stocks to watch (1–10 slots) from the 15-stock liquid universe.',
      'Enter your custom Capital per Stock, Daily Net Profit Goal, and MIS Leverage in Auto Trader or Risk Rules.',
      'Run the Two-Way Goal Planner to solve exact quantity and target price—or estimate daily net profit from your available capital.',
    ],
    platformOutput: [
      'Dynamic break-even and target prices solved after brokerage, STT, SEBI, exchange fees, stamp duty, and GST.',
      'Conservative, Balanced, Aggressive, and Minimum-Capital plans ranked per session regime.',
      'Automatic Daily Goal Lock halts new entries once your custom target is met.',
    ],
    destinationLabel: 'Open Auto Trader & Planner',
    destinationTab: 'goal_trader',
  },
  {
    id: 'step3',
    tabLabel: '03. Predefined or Custom Strategy',
    title: 'Pick Built-In Engines or Write Your Own Python Script',
    summary:
      'Select all 6 built-in signals together, pick specific predefined strategies (VWAP, ORB 15m, EMA 9/21, RSI, RVOL, Mean Reversion), or open Custom Python Studio to inspect engine source files and backtest your own code.',
    userActions: [
      'Inspect every built-in Python engine script directly in the read-only viewer.',
      'Author or edit a custom Python function def evaluate(candles, params) in the dark editor.',
      'Backtest your custom script on any NSE symbol and scenario, then select it directly inside Auto Trader.',
    ],
    platformOutput: [
      'AST-sandbox validator blocks unsafe imports while providing EMA, RSI, VWAP, ATR, ADX, and regime helpers.',
      'Monte Carlo stress-testing and parameter sweeps quantify drawdown and ruin probability before automation.',
      'Saved custom scripts execute live/replay bar-by-bar inside the Auto Trader.',
    ],
    destinationLabel: 'Open Python Strategy Studio',
    destinationTab: 'custom_scripts',
  },
  {
    id: 'step4',
    tabLabel: '04. Paper Auto-Trade',
    title: 'Execute Replay Tests or Live-Feed Paper Automation',
    summary:
      'Start the Auto-Trader using either Replay candles (1x–20x speed) or live Upstox market ticks (100ms–2s polling). Open paper trades are monitored tick-by-tick for stop-loss, trailing breakeven, and 3:15 PM MIS safety square-off.',
    userActions: [
      'Select All-6 Confluence, specific Predefined setups, or one of your Custom Python scripts.',
      'Choose Standard Bracket SL/TP exit or enable Wait-for-Profit intraday holding with 3:15 PM square-off guard.',
      'Watch live candlesticks, MFE/MAE excursions, price/VWAP alerts, and Telegram command notifications.',
    ],
    platformOutput: [
      'Deterministic paper fills logged with full reasoning in the Decision Wire.',
      'Separate Replay Summary vs Live Upstox Paper Summary tracked cleanly side by side.',
      'One-click Emergency Kill Switch squares off all open paper positions instantly.',
    ],
    destinationLabel: 'Open Live & Replay Terminal',
    destinationTab: 'terminal',
  },
  {
    id: 'step5',
    tabLabel: '05. Audit P&L & Export',
    title: 'Rank Strategy × Stock Profit, Journal & Download Code',
    summary:
      'Review every closed trade in Microsoft SQL Server (MSSQL), sort every strategy-and-stock combination from most profitable to largest loss, inspect exact configured settings, or download CSVs and the complete local-runnable project ZIP.',
    userActions: [
      'Open Strategy × Stock P&L to sort pairings by Net P&L, Win Rate, Trade Count, or Total Fees.',
      'Expand any row to review trade-level charges, entry/exit prices, and configuration parameters.',
      'Export trade CSVs, tax breakdowns, or download the full project ZIP with local setup guides.',
    ],
    platformOutput: [
      'Attribution separates high-edge setups from fee-dragged or choppy-regime losses.',
      'Pre-market playbook notes and daily discipline scores accumulate over sessions.',
      'Self-contained ZIP bundle runs locally with MSSQL in one terminal.',
    ],
    destinationLabel: 'View Strategy × Stock P&L',
    destinationTab: 'strategy_pnl',
  },
];

@Component({
  selector: 'app-workflow-guide',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './workflow-guide.component.html',
  styleUrl: './workflow-guide.component.css',
})
export class WorkflowGuideComponent {
  readonly ArrowRightIcon = ArrowRight;
  readonly CheckCircle2Icon = CheckCircle2;
  readonly steps = WORKFLOW_STEPS;

  @Input() actionPrefix = 'Explore in Desk';
  @Input() showAction = true;
  @Output() stepAction = new EventEmitter<NavTab>();

  activeId = WORKFLOW_STEPS[0].id;

  get current(): WorkflowStep {
    return this.steps.find((s) => s.id === this.activeId) || this.steps[0];
  }
}
