export type CreateProvinceInput = {
  id: string; // "25"
  name: string;
};

export type CreateMunicipalityInput = {
  id: string; // "2504"
  name: string;
  provinceId: string; // "25"
};

/*
 el id del centro: "25040102" se descompone en municipio(4) + tipo(2) + consecutivo(2). 
 Los dos últimos dígitos (01, 02...) son el consecutivo y los dos anteriores (02, 03...) el tipo de centro. 
 En el modelo lo guardamos tal cual (id) y podemos derivar:
    municipalityId = id.slice(0,4), centerType = id.slice(4,6), consecutive = id.slice(6,8).
*/
export type CreateCenterInput = {
  id: string; // "25040102"
  name: string;
  municipalityId: string; // "2504"
  address?: string;
};

export type UpdateCenterInput = {
  name?: string;
  address?: string;
};

export type GeoFilterInput = {
  provinceId?: string;
  municipalityId?: string;
  name?: string;
};

export type Province = {
  id: string;
  name: string;
};

export type Municipality = {
  id: string;
  name: string;
  provinceId: string;
};

export type Center = {
  id: string;
  name: string;
  municipalityId: string;
  address?: string;
  createdAt: string;
};
