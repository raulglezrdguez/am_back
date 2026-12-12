export type DiagramNode = {
  id: string;
  type: string;
  position: {
    x: number;
    y: number;
  };
  data?: Record<string, any | null | undefined>;
};

export type DiagramEdge = {
  id: string;
  source: string;
  target: string;
  type?: string;
  data?: Record<string, any>;
};

export type DiagramViewport = {
  x?: number;
  y?: number;
  zoom?: number;
};

export type CreateDiagramInput = {
  exam: string;
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
  viewport?: DiagramViewport;
};

export type UpdateDiagramInput = {
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
  viewport?: DiagramViewport;
};

export type DiagramOutput = {
  id: string;
  _id: string;
  exam: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  viewport: DiagramViewport;
  createdAt: Date;
  updatedAt: Date;
};

export type DiagramListOutput = {
  diagrams: DiagramOutput[];
  totalCount: number;
};
