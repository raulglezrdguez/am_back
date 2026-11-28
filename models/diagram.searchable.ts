// Tipo mínimo del nodo tal como se persiste en Mongo (data es Mixed).
// No importamos el tipo del cliente (@xyflow/react) para no acoplar capas.
export type ServerNode = {
  id: string;
  type:
    | "input"
    | "question"
    | "http-request"
    | "gemini-info"
    | "gemini"
    | "output";
  position: { x: number; y: number };
  data: Record<string, unknown>;
};

type QuestionData = {
  question: string;
  questionType: "text" | "select" | "number";
  options?: Array<{ id: string; value: string; content?: string }>;
};

export type SearchableQuestion = {
  nodeId: string;
  text: string;
  answerType: "RADIO" | "TEXT" | "NUMBER";
  optionValues: string[];
};

const ANSWER_TYPE_MAP: Record<
  QuestionData["questionType"],
  SearchableQuestion["answerType"]
> = {
  select: "RADIO",
  text: "TEXT",
  number: "NUMBER",
};

export function buildSearchableQuestions(
  nodes: ReadonlyArray<ServerNode>,
): SearchableQuestion[] {
  const out: SearchableQuestion[] = [];
  for (const n of nodes) {
    if (n.type !== "question") continue;
    const d = n.data as unknown as QuestionData;
    out.push({
      nodeId: n.id,
      text: d.question,
      answerType: ANSWER_TYPE_MAP[d.questionType],
      optionValues: (d.options ?? []).map((o) => o.value),
    });
  }
  return out;
}
