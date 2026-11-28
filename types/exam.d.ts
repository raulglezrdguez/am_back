export type CreateExamInput = {
  title: string;
  subtitle: string;
  instructions: string;
  description: string;
  author: string;
  year: number;
  public: boolean;
};

export type UpdateExamPropertiesInput = {
  title?: string;
  subtitle?: string;
  instructions?: string;
  description?: string;
  author?: string;
  year?: number;
  public?: boolean;
};
