export const statTypeDefs = `#graphql
    type StatResult {
        value: String!
        text: String!
    }

    type StatAnswer {
        id: String!
        answer: String!
        nodeType: NodeType!
        questionText: String
        answerType: AnswerType
    }

    type Stat {
        _id: ID!
        exam: Exam!
        patient: Patient!
        author: User!
        completedAt: Date!
        result: StatResult!
        answers: [StatAnswer!]!
        address: String
        center: Center
        createdAt: String!
    }

    type StatOutput {
        _id: ID!
        exam: Exam!
        patient: Patient
        author: User!
        completedAt: Date!
        result: StatResult!
        answers: [StatAnswer!]!
        createdAt: String!
        address: String
        center: Center
    }

    input StatFilterInput {
        examId: ID
        completedAt: Date
        resultValue: String
        address: String
        centerId: String
    }

    type Query {
        getStatById(id: ID!): Stat
        getStatsByPatient(id: ID!): [Stat!]! 
        getStatsByExam(id: ID!): [Stat!]! 

        getStats(filter: StatFilterInput): [StatOutput!]! 
        countStatsByAnswer(questionText: String!, answer: String!): Int!
    }

    input StatResultInput {
        value: String!
        text: String!
    }

    input StatAnswerInput {
        id: String!
        answer: String!
        nodeType: NodeType!
        questionText: String
        answerType: AnswerType
    }

    input CreateStatInput {
        examId: ID!
        patientId: ID!
        completedAt: Date!
        result: StatResultInput!
        answers: [StatAnswerInput!]!
        address: String
        centerId: String
    }

    type Mutation {
        createStat(input: CreateStatInput): Stat
        deleteStat(id: ID!): StatOutput
    }
 `;
