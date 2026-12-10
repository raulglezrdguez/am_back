export type StatResult = {
  value: string;
  text: string;
};

export type StatNodeType =
  | "input"
  | "question"
  | "http_request"
  | "open_router"
  | "output";

export type StatAnswer = {
  id: string;
  answer: string;
  nodeType: StatNodeType;
  questionText?: string;
  answerType?: "SELECT" | "TEXT" | "NUMBER";
};

export type CreateStatInput = {
  examId: string;
  patientId: string;
  authorId: string;
  completedAt: string;
  result: StatResult;
  answers: StatAnswer[];
  address?: string;
  centerId?: string; // id de 8 dígitos del Center (ej. "25040102")
};

export type StatFilterInput = {
  examId?: string;
  completedAt?: string;
  resultValue?: string;
  address?: string;
  centerId?: string; // filtrar por centro
};

export type StatOutput = {
  id: string;
  exam: Exam;
  author: User;
  completedAt: string;
  result: StatResult;
  answers: StatAnswer[];
  createdAt: string;
  address?: string;
  center?: Center; // poblado
};

export type Stat = {
  id: string;
  exam: string;
  patient: string;
  author: string;
  completedAt: string;
  result: StatResult;
  answers: StatAnswer[];
  address?: string;
  center?: string; // id string del Center
  createdAt: string;
};
