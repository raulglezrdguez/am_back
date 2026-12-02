export const openRouterTypeDefs = `#graphql
    type OpenRouterConfig {
        _id: ID!
        user: ID!
        label: String!
        hasKey: Boolean!
        keyHint: String!
        defaultModel: String!
        models: [String!]!
        temperature: Float!
        isActive: Boolean!
        updatedAt: String!
    }

    type OpenRouterExecutionResult {
        output: String!
        modelUsed: String!
    }

    input OpenRouterConfigInput {
        key: String
        label: String
        defaultModel: String
        models: [String!]
        temperature: Float
        isActive: Boolean
    }

    input ExecuteOpenRouterInput {
        prompt: String!
        model: String
        temperature: Float
    }

    extend type Query {
        myOpenRouterConfig: OpenRouterConfig
    }

    extend type Mutation {
        upsertOpenRouterConfig(input: OpenRouterConfigInput!): OpenRouterConfig!
        deleteOpenRouterConfig: Boolean!
        executeOpenRouterNode(input: ExecuteOpenRouterInput!): OpenRouterExecutionResult!
    }
`;
