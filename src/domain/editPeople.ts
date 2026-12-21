import type { FamilyData, Person } from "./types";

// 元のデータは書き換えず、変更後のデータを新しく作って返す

export function createPerson(): Person {
  return {
    id: crypto.randomUUID(),
    name: "",
    familyName: "",
    givenName: "",
    maidenName: "",
    role: "",
    gender: "",
    birth: "",
    lifeStatus: "",
    death: "",
    era: "",
    photoNote: "",
    photoData: "",
    job: "",
    trait: "",
  };
}

export function addPerson(data: FamilyData, person: Person): FamilyData {
  return { ...data, people: [...data.people, person] };
}

export function updatePerson(data: FamilyData, person: Person): FamilyData {
  return {
    ...data,
    people: data.people.map((p) => (p.id === person.id ? person : p)),
  };
}

/** 人物と、その人物につながる関係をまとめて削除する */
export function removePerson(data: FamilyData, id: string): FamilyData {
  return {
    people: data.people.filter((p) => p.id !== id),
    relations: data.relations.filter((r) => r.fromId !== id && r.toId !== id),
  };
}
