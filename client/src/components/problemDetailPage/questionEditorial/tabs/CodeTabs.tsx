import React, { useState } from "react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/editorialCodeTabs";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Check, Copy } from "lucide-react";

export type EditorialLanguage = "cpp" | "java" | "python" | "js";

type CodeTabsProps = {
  cppCode: string;
  jsCode: string;
  pythonCode: string;
  javaCode: string;
  // When both are passed, the selected language is controlled by the parent
  // so every approach on the page can switch language together. Without them
  // the component keeps its own selection, exactly like before.
  language?: EditorialLanguage;
  onLanguageChange?: (language: EditorialLanguage) => void;
};

const LANGUAGES: {
  value: EditorialLanguage;
  label: string;
  prism: string;
}[] = [
  { value: "cpp", label: "C++", prism: "cpp" },
  { value: "java", label: "Java", prism: "java" },
  { value: "python", label: "Python", prism: "python" },
  { value: "js", label: "JavaScript", prism: "javascript" },
];

const CodeTabs: React.FC<CodeTabsProps> = ({
  cppCode,
  jsCode,
  pythonCode,
  javaCode,
  language,
  onLanguageChange,
}) => {
  const [internalLanguage, setInternalLanguage] =
    useState<EditorialLanguage>("cpp");
  const [copied, setCopied] = useState(false);

  const activeLanguage = language ?? internalLanguage;

  const codeByLanguage: Record<EditorialLanguage, string> = {
    cpp: cppCode,
    java: javaCode,
    python: pythonCode,
    js: jsCode,
  };

  const handleLanguageChange = (value: string) => {
    const next = value as EditorialLanguage;
    setInternalLanguage(next);
    onLanguageChange?.(next);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeByLanguage[activeLanguage] ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Failed to copy code:", error);
    }
  };

  return (
    <Tabs
      value={activeLanguage}
      onValueChange={handleLanguageChange}
      className="w-full overflow-hidden rounded-xl border border-black/10 dark:border-white/10 bg-[#1e1e1e]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-secondary px-2 py-1.5">
        <TabsList className="h-auto gap-0.5 rounded-lg bg-background p-0.5 text-muted-foreground">
          {LANGUAGES.map((lang) => (
            <TabsTrigger
              key={lang.value}
              value={lang.value}
              className="flex-none rounded-md px-3 py-1 text-[13px] data-[state=active]:shadow-sm"
            >
              {lang.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors hover:bg-background ${
            copied
              ? "text-brand"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {LANGUAGES.map((lang) => (
        <TabsContent
          key={lang.value}
          value={lang.value}
          className="mt-0 max-h-[40vh] overflow-auto text-black"
        >
          <SyntaxHighlighter
            language={lang.prism}
            style={vscDarkPlus}
            showLineNumbers
            lineNumberStyle={{ minWidth: "2.5em", opacity: 0.5 }}
            customStyle={{
              margin: 0,
              borderRadius: 0,
              padding: "14px 16px",
              fontSize: "13px",
              lineHeight: 1.65,
              background: "transparent",
            }}
          >
            {codeByLanguage[lang.value] ?? ""}
          </SyntaxHighlighter>
        </TabsContent>
      ))}
    </Tabs>
  );
};
export default CodeTabs;
