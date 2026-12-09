export const geoTypeDefs = `#graphql
    type Province {
        id: ID!
        name: String!
    }

    type Municipality {
        id: ID!
        name: String!
        provinceId: String!
    }

    type Center {
        id: ID!
        name: String!
        municipalityId: String!
        provinceId: String!
        centerType: String!
        consecutive: String!
        address: String
        createdAt: String!
    }

    input GeoFilterInput {
        provinceId: String
        municipalityId: String
        name: String
    }

    input CreateProvinceInput {
        id: String!
        name: String!
    }

    input CreateMunicipalityInput {
        id: String!
        name: String!
        provinceId: String!
    }

    input CreateCenterInput {
        id: String!
        name: String!
        municipalityId: String!
        address: String
    }

    input UpdateCenterInput {
        name: String
        address: String
    }

    type Query {
        getProvinces: [Province!]!
        getMunicipalities(provinceId: String): [Municipality!]!
        getCenters(filter: GeoFilterInput): [Center!]!
        getCenterById(id: ID!): Center
    }

    type Mutation {
        createProvince(input: CreateProvinceInput!): Province
        createMunicipality(input: CreateMunicipalityInput!): Municipality
        createCenter(input: CreateCenterInput!): Center
        updateCenter(id: ID!, input: UpdateCenterInput!): Center
        deleteCenter(id: ID!): Center
        # opcionales para limpiar catálogo
        deleteMunicipality(id: ID!): Municipality
        deleteProvince(id: ID!): Province
    }
`;
