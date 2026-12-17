import { useState } from "preact/hooks";

const periods = {
  week: { label: "This week", values: [12, 18, 9, 22, 16], labels: ["Mon", "Tue", "Wed", "Thu", "Fri"], target: 15 },
  month: { label: "This month", values: [64, 72, 58, 81], labels: ["Week 1", "Week 2", "Week 3", "Week 4"], target: 70 }
} as const;

type Period = keyof typeof periods;

/** Dependency-free labeled bar chart with a matching text table. */
export function ChartsDemo() {
  const [period, setPeriod] = useState<Period>("week");
  const data = periods[period];
  return (
    <div className="chart-demo">
      <label className="form-label" htmlFor="chart-period">Period</label>
      <select id="chart-period" className="form-input chart-period" value={period} onChange={event => setPeriod(event.currentTarget.value as Period)}>
        <option value="week">This week</option>
        <option value="month">This month</option>
      </select>
      <div className="bar-chart" role="img" aria-label={`${data.label} completion chart. Target is ${data.target} percent.`}>
        <span className="chart-target" style={{ bottom: `${data.target}%` }}><span>Target {data.target}%</span></span>
        {data.values.map((value, index) => (
          <div className="bar-chart-item" key={data.labels[index]}>
            <span className="bar" style={{ height: `${value}%` }}><span className="bar-value">{value}%</span></span>
            <span className="bar-label">{data.labels[index]}</span>
          </div>
        ))}
      </div>
      <table className="chart-table">
        <caption>{data.label} values</caption>
        <thead><tr><th scope="col">Period</th><th scope="col">Complete</th><th scope="col">Target</th></tr></thead>
        <tbody>{data.values.map((value, index) => <tr key={data.labels[index]}><th scope="row">{data.labels[index]}</th><td>{value}%</td><td>{data.target}%</td></tr>)}</tbody>
      </table>
    </div>
  );
}
