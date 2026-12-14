"use client";

import { AlertCircle, Download, Info } from "lucide-react";
import { useProject } from "@/components/project-store";
import { estimateProject, formatMoney, formatRange } from "@/lib/pricing";

export function EstimatePanel() {
  const { state, setCurrency } = useProject();
  const estimate = estimateProject(state.revision, state.currency);

  return (
    <section className="estimate-view" aria-labelledby="estimate-title">
      <div className="estimate-view__heading">
        <div>
          <span className="eyebrow">Step 4 · {state.currency === "CAD" ? "Canada" : "United States"}</span>
          <h1 id="estimate-title">What it may cost.</h1>
          <p>A rough price for the windows and doors in this design. Taxes and installation are not included.</p>
        </div>
        <div className="segmented-control" aria-label="Currency">
          {(["USD", "CAD"] as const).map((currency) => (
            <button key={currency} type="button" className={state.currency === currency ? "is-active" : ""} onClick={() => setCurrency(currency)}>{currency}</button>
          ))}
        </div>
      </div>
      <div className="demo-notice" role="note"><Info size={19} /><span><strong>Demo prices.</strong> These are examples, not live supplier prices.</span></div>
      <div className="estimate-total" aria-live="polite" aria-atomic="true">
        <div>
          <span>Your preliminary range</span>
          <small>Product only · not a binding quote</small>
        </div>
        <strong>{formatMoney(estimate.total.low, state.currency)}–{formatMoney(estimate.total.high, state.currency)}</strong>
      </div>
      <h2 className="estimate-table__title">Each window and door</h2>
      <div className="estimate-table-wrap">
        <table className="estimate-table">
          <thead><tr><th>Room</th><th>Style</th><th>Price range</th></tr></thead>
          <tbody>
            {estimate.lines.map((line) => (
              <tr key={line.openingId}>
                <td>{line.label}</td>
                <td>{line.productName}</td>
                <td>{formatRange(line, state.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {estimate.unpriced.length > 0 && (
        <div className="demo-notice demo-notice--warning"><AlertCircle size={19} /><span>{estimate.unpriced.length} {estimate.unpriced.length === 1 ? "window or door is" : "windows or doors are"} not priced because the current style does not fit its size.</span></div>
      )}
      <button type="button" className="button button--secondary button--large estimate-print" onClick={() => window.print()}><Download size={18} /> Print this estimate</button>
    </section>
  );
}
