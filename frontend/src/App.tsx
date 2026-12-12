import { useState } from "react";
import { analyze, loadSavedRun } from "./api";
import type { AnalyzeRequest, AnalyzeResponse } from "./types";
import InputForm from "./components/InputForm";
import ScoreBanner from "./components/ScoreBanner";
import SharedLines from "./components/SharedLines";
import Rewrites from "./components/Rewrites";
import MarkedUp from "./components/MarkedUp";

export default function App() {
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run(task: () => Promise<AnalyzeResponse>) {
    setLoading(true);
    setError("");
    try {
      setResult(await task());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header className="mast">
        <h1>Blend<span>IQ</span></h1>
        <p className="tagline">Sounds like everyone else? Find the lines you share with nearby competitors, then make them yours.</p>
      </header>
      <InputForm
        loading={loading}
        onSubmit={(req: AnalyzeRequest) => run(() => analyze(req))}
        onLoadSaved={() => run(loadSavedRun)}
      />
      {error && <p className="error" role="alert">{error}</p>}
      {result && (
        <>
          <ScoreBanner result={result} />
          <MarkedUp key={result.request.website + result.score} result={result} />
          <SharedLines shared={result.shared} ownerUrl={result.request.website} />
          <Rewrites rewrites={result.rewrites} />
        </>
      )}
    </main>
  );
}
