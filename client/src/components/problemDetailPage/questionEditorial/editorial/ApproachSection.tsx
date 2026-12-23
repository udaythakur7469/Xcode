import React from "react";
import CodeTabs, { EditorialLanguage } from "../tabs/CodeTabs";

type ApproachSectionProps = {
  // id used by the sticky approach switcher to scroll to this section
  sectionId: string;
  registerRef: (element: HTMLElement | null) => void;
  index: number;
  title: string;
  recommended?: boolean;
  intuition: string;
  algorithm: string;
  cppCode: string;
  jsCode: string;
  pythonCode: string;
  javaCode: string;
  timeComplexity: string;
  spaceComplexity: string;
  language: EditorialLanguage;
  onLanguageChange: (language: EditorialLanguage) => void;
};

// A complexity string looks like "O(n²). Explanation of why." — the first
// sentence is the value and the rest is the explanation.
const splitComplexity = (text: string) => {
  const [value, ...rest] = text.split(".");
  return { value: value.trim(), detail: rest.join(".").trim() };
};

const ComplexityCard: React.FC<{ label: string; text: string }> = ({
  label,
  text,
}) => {
  const { value, detail } = splitComplexity(text);
  return (
    <div className="rounded-xl border border-black/10 dark:border-white/10 bg-secondary p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-mono text-lg font-semibold">{value}</p>
      {detail && (
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          {detail}
        </p>
      )}
    </div>
  );
};

const ApproachSection: React.FC<ApproachSectionProps> = ({
  sectionId,
  registerRef,
  index,
  title,
  recommended = false,
  intuition,
  algorithm,
  cppCode,
  jsCode,
  pythonCode,
  javaCode,
  timeComplexity,
  spaceComplexity,
  language,
  onLanguageChange,
}) => {
  return (
    <section id={sectionId} ref={registerRef} className="scroll-mt-16">
      <div className="mb-1.5 flex items-center gap-2.5">
        <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs text-muted-foreground">
          Approach {index}
        </span>
        {recommended && (
          <span className="rounded-full bg-brand-muted px-2.5 py-0.5 text-xs font-semibold text-brand">
            Recommended
          </span>
        )}
      </div>
      <h3 className="text-xl font-bold tracking-tight">{title}</h3>

      <h4 className="mb-1.5 mt-5 text-[15px] font-semibold">Intuition</h4>
      <p className="whitespace-pre-line text-[15px] leading-7 text-foreground">
        {intuition}
      </p>

      <h4 className="mb-1.5 mt-5 text-[15px] font-semibold">Algorithm</h4>
      <p className="whitespace-pre-line text-[15px] leading-7 text-foreground">
        {algorithm}
      </p>

      <h4 className="mb-2 mt-5 text-[15px] font-semibold">Implementation</h4>
      <CodeTabs
        cppCode={cppCode}
        jsCode={jsCode}
        pythonCode={pythonCode}
        javaCode={javaCode}
        language={language}
        onLanguageChange={onLanguageChange}
      />

      {(timeComplexity || spaceComplexity) && (
        <>
          <h4 className="mb-2 mt-5 text-[15px] font-semibold">
            Complexity analysis
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {timeComplexity && (
              <ComplexityCard label="Time complexity" text={timeComplexity} />
            )}
            {spaceComplexity && (
              <ComplexityCard label="Space complexity" text={spaceComplexity} />
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default ApproachSection;
