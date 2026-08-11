"use client";

import { useState } from "react";

const steps = ["Name your studio", "Upload a concept", "Invite your first client"];

export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [clientEmail, setClientEmail] = useState("");

  return (
    <main>
      <p>Step {step + 1} of {steps.length}</p>
      <h1>{steps[step]}</h1>
      {step === 2 ? (
        <label>
          Client email
          <input required value={clientEmail} onChange={(event) => setClientEmail(event.target.value)} />
        </label>
      ) : null}
      <button disabled={step === 2 && !clientEmail} onClick={() => setStep(step + 1)}>
        Continue
      </button>
    </main>
  );
}
