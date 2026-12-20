import { z } from "zod";

// DeepSeekFlow Typert wire descriptors：参数白名单，Gateway 严格校验 args 字段。
const unknown = (typeSymbol) => ({
  mode: "strict",
  typeSymbol,
  create: () => z.unknown()
});
const invocation = (service, namespace, method, parameter, implementation) => ({
  id: `deepseek-flow#${namespace}/${method}`,
  service,
  namespace,
  method,
  ...(implementation === undefined ? {} : { implementation }),
  invocation: { kind: "direct" },
  parameters: (Array.isArray(parameter) ? parameter : parameter === undefined ? [] : [parameter]).map((name) => ({
    name,
    wire: name,
    source: "json",
    codec: unknown(`deepseek-flow/types#${name}`)
  })),
  result: unknown(`deepseek-flow/types#${namespace}.${method}.result`)
});

export const descriptors = [
  invocation("deepseekFlow", "dflow", "list", ["sessionId"]),
  invocation("deepseekFlow", "dflow", "allFlows", ["sessionId"]),
  invocation("deepseekFlow", "dflow", "activate", "request"),
  invocation("deepseekFlow", "dflow", "get", ["sessionId", "id"]),
  invocation("deepseekFlow", "dflow", "create", "request"),
  invocation("deepseekFlow", "dflow", "put", ["flow", "sessionId"]),
  invocation("deepseekFlow", "dflow", "delete", ["sessionId", "id", "shared"]),
  invocation("deepseekFlow", "dflow", "versions", "request"),
  invocation("deepseekFlow", "dflow", "revisions", ["sessionId"]),
  invocation("deepseekFlow", "dflow", "liveState", ["sessionId", "flowId"]),
  invocation("deepseekFlow", "dflow", "runState", ["sessionId", "flowId"]),
  invocation("deepseekFlow", "dflow", "draftSave", "request"),
  invocation("deepseekFlow", "dflow", "draftGet", ["sessionId", "flowId"]),
  invocation("deepseekFlow", "dflow", "draftClear", ["sessionId", "flowId"]),
  invocation("deepseekFlow", "dflow", "assist", "request"),
  invocation("deepseekFlow", "dflow", "topologyApply", "request"),
  invocation("deepseekFlow", "dflow", "finalizePending", ["sessionId", "id"]),
  invocation("deepseekFlow", "dflow", "topologyFinalize", "request"),
  invocation("deepseekFlow", "dflow", "assistCancel", "request"),
  invocation("deepseekFlow", "dflow", "assistHistory", ["sessionId", "key"]),
  invocation("deepseekFlow", "dflow", "models"),
  invocation("deepseekFlow", "dflow", "resident"),
  invocation("deepseekFlow", "dflow", "setResident", "request"),
  invocation("deepseekFlow", "dflow", "hubCatalog", "request"),
  invocation("deepseekFlow", "dflow", "hubPreviewInstall", "request"),
  invocation("deepseekFlow", "dflow", "hubInstall", "request"),
  invocation("deepseekFlow", "dflow", "hubSubmissions", "request"),
  invocation("deepseekFlow", "dflow", "hubPrepareUpload", "request"),
  invocation("deepseekFlow", "dflow", "hubUpload", "request")
];
