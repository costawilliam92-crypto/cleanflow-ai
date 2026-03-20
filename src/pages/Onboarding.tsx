import { useState } from "react";
import { auth, db } from "../firebase";
import { doc, setDoc, updateDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { Sparkles, Check } from "lucide-react";

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    businessName: "",
    serviceType: "House cleaning",
    serviceAreas: "",
    basePrice2Bed: 120,
    basePrice3Bed: 150,
    vacateCleanStart: 250,
    primaryLanguage: "English",
    workingHours: "Monday – Saturday, 8:00 – 17:00"
  });

  const handleSubmit = async () => {
    if (!auth.currentUser) return;

    try {
      const businessData = {
        userId: auth.currentUser.uid,
        name: formData.businessName,
        serviceType: formData.serviceType,
        serviceAreas: formData.serviceAreas.split(",").map(s => s.trim()),
        basePrices: {
          "2 Bedroom": formData.basePrice2Bed,
          "3 Bedroom": formData.basePrice3Bed,
          "Vacate Clean": formData.vacateCleanStart
        },
        languages: [formData.primaryLanguage],
        workingHours: formData.workingHours,
        whatsappConnected: false
      };

      await setDoc(doc(db, "businesses", auth.currentUser.uid), businessData);
      await updateDoc(doc(db, "users", auth.currentUser.uid), { onboarded: true });
      onComplete();
      navigate("/");
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <div className="w-full max-w-2xl space-y-8 rounded-2xl bg-white p-8 shadow-sm border border-zinc-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <Sparkles size={18} />
            </div>
            <span className="font-semibold">Setup your business</span>
          </div>
          <div className="flex gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 w-12 rounded-full transition-colors ${
                  s <= step ? "bg-zinc-900" : "bg-zinc-200"
                }`}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Basic Information</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700">Business Name</label>
                <input
                  type="text"
                  className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                  placeholder="e.g. William Cleaning Services"
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">Service Type</label>
                <select
                  className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                  value={formData.serviceType}
                  onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })}
                >
                  <option>House cleaning</option>
                  <option>Vacate cleaning</option>
                  <option>Office cleaning</option>
                  <option>Carpet cleaning</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">Service Areas (comma separated)</label>
                <input
                  type="text"
                  className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                  placeholder="e.g. Perth, Joondalup, Fremantle"
                  value={formData.serviceAreas}
                  onChange={(e) => setFormData({ ...formData, serviceAreas: e.target.value })}
                />
              </div>
            </div>
            <button
              onClick={() => setStep(2)}
              className="w-full rounded-xl bg-zinc-900 py-3 font-semibold text-white transition-opacity hover:opacity-90"
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Pricing & Languages</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700">2 Bed Clean ($)</label>
                <input
                  type="number"
                  className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                  value={formData.basePrice2Bed}
                  onChange={(e) => setFormData({ ...formData, basePrice2Bed: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">3 Bed Clean ($)</label>
                <input
                  type="number"
                  className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                  value={formData.basePrice3Bed}
                  onChange={(e) => setFormData({ ...formData, basePrice3Bed: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700">Primary Language</label>
              <select
                className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                value={formData.primaryLanguage}
                onChange={(e) => setFormData({ ...formData, primaryLanguage: e.target.value })}
              >
                <option>English</option>
                <option>Portuguese</option>
                <option>Spanish</option>
                <option>Hindi</option>
              </select>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => setStep(1)}
                className="flex-1 rounded-xl border border-zinc-200 py-3 font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="flex-1 rounded-xl bg-zinc-900 py-3 font-semibold text-white hover:opacity-90"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Final Details</h2>
            <div>
              <label className="block text-sm font-medium text-zinc-700">Working Hours</label>
              <input
                type="text"
                className="mt-1 block w-full rounded-xl border border-zinc-200 px-4 py-2 focus:border-zinc-900 focus:outline-none"
                value={formData.workingHours}
                onChange={(e) => setFormData({ ...formData, workingHours: e.target.value })}
              />
            </div>
            <div className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-600">
              <p className="font-medium text-zinc-900">Summary:</p>
              <ul className="mt-2 space-y-1">
                <li className="flex items-center gap-2"><Check size={14} className="text-green-600" /> {formData.businessName}</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-green-600" /> {formData.serviceType}</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-green-600" /> {formData.primaryLanguage}</li>
              </ul>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => setStep(2)}
                className="flex-1 rounded-xl border border-zinc-200 py-3 font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                className="flex-1 rounded-xl bg-zinc-900 py-3 font-semibold text-white hover:opacity-90"
              >
                Finish Setup
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
