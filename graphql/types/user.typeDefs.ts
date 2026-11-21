export const userTypeDefs = `#graphql
  type User {
    id: ID!
    name: String!
    email: String!
    role: Int!
    status: Int!
    createdAt: Date!
    updatedAt: Date!
  }

  type Query {
    users: [User!]!
    user(id: ID!): User
  }

  type Mutation {
    updateUser(id: ID!, input: UpdateUserInput!): User
    deleteUser(id: ID!): User
    updateUserRole(id: ID!, role: Int!): User
    updateUserStatus(id: ID!, status: Int!): User
  }

  input UpdateUserInput {
    name: String
    email: String
  }
`;
