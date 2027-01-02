/*
 * SPDX-FileCopyrightText: 2025 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

// Types
export type {
  Morph,
  CnlNode,
  CnlEdge,
  CnlAttribute,
  CnlParseError,
  CnlQuery,
  CnlGraphData,
  NodeTypeSchema,
  RelationTypeSchema,
  AttributeTypeStructureField,
  AttributeTypeSchema,
  TransitionTypeSchema,
  FunctionTypeSchema,
  OperationType,
  CnlOperation,
  InferredEdge,
  InferenceResult,
  MorphData,
  QueryBindings,
  QueryResult,
  PrologInferenceResult
} from './types'

// Parser
export { canonicalRelationName, getOperationsFromCnl, relationLabel } from './cnl-parser'

// Editing CNL text by graph operations
export { editCnl, getLinesOfNode, getLinesOfRelation, getUnreadLines } from './cnl-edit'
export type {
  AttributeRef,
  CnlEdit,
  CnlEditFailure,
  CnlEditOptions,
  CnlEditResult,
  RelationRef,
  StructuralType
} from './cnl-edit'

// Graph builder
export { operationsToGraph } from './operations-to-graph'

// Morph registry
export { MorphRegistry } from './morph-registry'

// Validation
export { validateOperations } from './validate-operations'
export { getDomainHints } from './domain-hints'

// Inference
export { TransitiveClosureEngine, PrologInferenceEngine } from './inference-engine'
export type { InferenceEngine, AsyncInferenceEngine } from './inference-engine'

// Attribute inheritance
export { getInheritedAttributes } from './inheritance'
export type { InheritedAttribute } from './inheritance'

// Schemas
export { nodeTypes, relationTypes, attributeTypes, transitionTypes, functionTypes } from './schemas'

// Schema store
export { setUserSchemas, getUserSchemas, getStoreVersion, getMergedSchemas, getMergedSchemasWith } from './schema-store'
export type { ParsedUserSchemas, MergedSchemas } from './schema-store'

// Schema serializer
export { serializeSchemas } from './serialize-schemas'

// Schema parser
export { parseSchemaBlock, mergeSchemaResults } from './schema-parser'
export type { SchemaParseError, SchemaParseResult } from './schema-parser'

// Prolog bridge
export { generatePrologProgram, executePrologQueries, queryInferredRelations } from './prolog-bridge'

// Math evaluator
export { evaluateExpression, parseExpression } from './nodebook-evaluator'

// Running processes
export { addMore, buildRunModel, canRun, recordAll, runAll, runOnce, showNumber } from './process-run'
export type { AccountType, RunKind, RunModel, RunResult, RunState } from './process-run'

// Equation to Petri net
export { expressionToPetriNetOps } from './equation-to-pn'

// Text analyzer
export {
  AnnotationCategory,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  CATEGORY_GROUPS,
  MAX_ACTIVE_CATEGORIES
} from './text-analyzer/analyzer-types'
export type {
  TextSpan,
  AnalysisResult,
  AnalysisDebugInfo,
  RenderedSegment,
  NodeClassification
} from './text-analyzer/analyzer-types'
export { resolveSpans, getSpanTooltip } from './text-analyzer/span-resolver'
export { analyzeViaLlm, checkLlmStatus } from './text-analyzer/llm-client'
export { analyzeWithFallback } from './text-analyzer/fallback-pipeline'
export { analyzeWithKeywords } from './text-analyzer/category-rules'

// Stats & scoring
export { computeNodeBookScore, computeNodeBookStatsFromMarkdown } from './stats'
export type { NodeBookScore, NodeBookStats, NodeBookStatsResult, ScoreCategory } from './stats'
