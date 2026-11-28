export const diagramTypeDefs = `#graphql
    scalar JSONObject
    
    type NodePosition {
        x: Float!
        y: Float!
    }

    type FlowNode {
        id: ID!
        type: String!  
        position: NodePosition!
        data: JSONObject 
    }

    type FlowEdge {
        id: ID!
        source: String!  # ID del nodo de origen
        target: String!  # ID del nodo de destino
        type: String
        data: JSONObject
    }

    type FlowViewport {
        x: Float!
        y: Float!
        zoom: Float!
    }

    type Diagram {
        _id: ID!

        exam: Exam!
        nodes: [FlowNode!]!
        edges: [FlowEdge!]!
        
        viewport: FlowViewport
        
        createdAt: Date!
        updatedAt: Date!
    }

    type DiagramPage {
        items: [Diagram!]!
        nextCursor: String
        hasMore: Boolean!
    }

    type Query {
        # Obtener todos los diagramas del usuario
        myDiagrams(cursor: String, limit: Int): DiagramPage!
        # Obtener un diagrama del usuario por ID
        myDiagram(examId: ID!): Diagram
        # Obtener los diagramas públicos
        publicDiagrams: [Diagram!]!
        # Obtener un diagrama público por ID
        publicDiagram(examId: ID!): Diagram
        # Obtener todos los diagramas para user admin (públicos y privados)
        rootDiagrams: [Diagram!]!
        # Obtener un diagrama por ID para user admin (público o privado)
        rootDiagram(id: ID!): Diagram
        diagramByExam(examId: ID!): Diagram
    }

    input FlowViewportInput {
        x: Float
        y: Float
        zoom: Float
    }

    input CreateDiagramInput {
        exam: ID!
        nodes: [JSONObject!]!
        edges: [JSONObject!]!
        viewport: FlowViewportInput
    }

    input UpdateDiagramInput {
        nodes: [JSONObject!] # Usamos JSONObject porque la entrada es compleja y variada
        edges: [JSONObject!]
        viewport: FlowViewportInput
    }

    type Mutation {
        # Crear un nuevo diagrama
        createDiagram(input: CreateDiagramInput!): Diagram!

        # Actualizar un diagrama existente
        updateDiagram(id: ID!, input: UpdateDiagramInput!): Diagram!

        # Eliminar un diagrama
        deleteDiagram(id: ID!): Diagram!

        # Modificar un diagrama como usuario root
        rootUpdateDiagram(id: ID!, input: UpdateDiagramInput!): Diagram!

        # Eliminar un diagrama como usuario root
        rootDeleteDiagram(id: ID!): Diagram!
    }
  
`;
