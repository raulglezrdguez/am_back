export const examTypeDefs = `#graphql
    enum AnswerType {
        RADIO
        TEXT
        NUMBER
    }

    enum NodeType {
        input
        question
        http_request
        gemini_info
        gemini
        output
    }

    type Exam {
        _id: ID!
        title: String!
        subtitle: String!
        instructions: String!
        description: String!
        author: User!
        year: Int!
        public: Boolean!
        diagram: Diagram
        createdAt: Date!
        updatedAt: Date!
    }

    type Query {
        exams: [Exam!]!
        exam(id: ID!): Exam
        myExams: [Exam!]!
        searchExamsByQuestion(filter: ExamQuestionFilterInput!): [Exam!]!
    }

    input ExamQuestionFilterInput {
        text: String
        answerType: AnswerType
        optionValue: String
    }

    input CreateExamInput {
        title: String!
        subtitle: String!
        instructions: String!
        description: String!
        year: Int!
        public: Boolean!
    }

    input UpdateExamPropertiesInput {
        title: String
        subtitle: String
        instructions: String
        description: String
        year: Int
        public: Boolean
    }

    type Mutation {
        createExam(input: CreateExamInput!): Exam

        updateExamProperties(id: ID!, input: UpdateExamPropertiesInput!): Exam

        deleteExam(id: ID!): Exam
    }
`;
