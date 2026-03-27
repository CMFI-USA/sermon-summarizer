"use client";

const STEPS = [
  { label: "Extracting transcript…", icon: "📝" },
  { label: "Analyzing sermon…", icon: "🤖" },
  { label: "Done ✓", icon: "✅" },
];

interface Props {
  currentStep: number; // 0, 1, 2
}

export default function ProgressStepper({ currentStep }: Props) {
  return (
    <div className="mx-auto my-8 flex max-w-md flex-col gap-4">
      {STEPS.map((step, i) => {
        const isActive = i === currentStep;
        const isDone = i < currentStep;
        return (
          <div
            key={step.label}
            className={`flex items-center gap-3 rounded-lg border px-4 py-3 transition-all ${
              isActive
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : isDone
                  ? "border-green-300 bg-green-50 text-green-700"
                  : "border-gray-200 text-gray-400"
            }`}
          >
            <span className="text-xl">{step.icon}</span>
            <span className="text-sm font-medium">{step.label}</span>
            {isActive && (
              <span className="ml-auto h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            )}
          </div>
        );
      })}
    </div>
  );
}
