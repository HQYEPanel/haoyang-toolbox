declare module "relationship.js" {
  interface RelationshipOptions {
    text: string;
    sex?: 0 | 1;
    reverse?: boolean;
    type?: string;
  }
  const relationship: (options: RelationshipOptions) => string[] | string;
  export default relationship;
}

declare module "relationship.js/zh-HK" {
  interface RelationshipOptions {
    text: string;
    sex?: 0 | 1;
    reverse?: boolean;
    type?: string;
  }
  const relationship: (options: RelationshipOptions) => string[] | string;
  export default relationship;
}
