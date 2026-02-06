'use client'

/**
 * Bug Triage & Debugging Assistant
 *
 * Comprehensive dashboard with multi-format reports, severity tracking, and intelligent routing.
 */

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Bug,
  GitBranch,
  Users,
  Clock,
  Target,
  Code,
  FileText,
  Send,
  ExternalLink,
  Activity,
  XCircle
} from 'lucide-react'

// Agent IDs
const AGENT_IDS = {
  BUG_TRIAGE_COORDINATOR: '6985707af5dba64760ed7e87',
  TEAM_ROUTER: '698570902237a2c55706af61'
}

// TypeScript Interfaces
interface BugTriageResult {
  severity_level: 'critical' | 'high' | 'medium' | 'low'
  impact_scope: string
  executive_summary: string
  technical_analysis: string
  action_items: string[]
  similar_bugs: SimilarBug[]
  escalation_required: boolean
  escalation_reason?: string
}

interface SimilarBug {
  title: string
  url?: string
  resolution_time?: string
  similarity_score?: number
}

interface TeamRouterResult {
  assigned_to: string
  expertise_match_score: number
  assignment_rationale: string
  github_issue_updated: boolean
}

interface AnalysisStage {
  id: string
  label: string
  status: 'pending' | 'in-progress' | 'completed'
}

interface BugAnalysis {
  id: string
  title: string
  severity: 'critical' | 'high' | 'medium' | 'low'
  timestamp: string
  triageResult?: BugTriageResult
  routingResult?: TeamRouterResult
}

// Severity color mapping
const severityColors = {
  critical: 'bg-red-600 text-white border-red-600',
  high: 'bg-orange-500 text-white border-orange-500',
  medium: 'bg-yellow-500 text-black border-yellow-500',
  low: 'bg-green-600 text-white border-green-600'
}

const severityTextColors = {
  critical: 'text-red-500',
  high: 'text-orange-500',
  medium: 'text-yellow-500',
  low: 'text-green-500'
}

// Severity Badge Component
function SeverityBadge({ severity }: { severity: 'critical' | 'high' | 'medium' | 'low' }) {
  return (
    <Badge className={`${severityColors[severity]} px-3 py-1 text-sm font-bold uppercase`}>
      {severity}
    </Badge>
  )
}

// Progress Stepper Component
function ProgressStepper({ stages }: { stages: AnalysisStage[] }) {
  return (
    <div className="flex items-center justify-between w-full mb-8">
      {stages.map((stage, index) => (
        <div key={stage.id} className="flex items-center flex-1">
          <div className="flex flex-col items-center flex-1">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 ${
              stage.status === 'completed'
                ? 'bg-blue-600 border-blue-600'
                : stage.status === 'in-progress'
                ? 'bg-blue-500 border-blue-500 animate-pulse'
                : 'bg-gray-700 border-gray-600'
            }`}>
              {stage.status === 'completed' ? (
                <CheckCircle2 className="w-6 h-6 text-white" />
              ) : stage.status === 'in-progress' ? (
                <Loader2 className="w-6 h-6 text-white animate-spin" />
              ) : (
                <div className="w-3 h-3 bg-gray-500 rounded-full" />
              )}
            </div>
            <span className={`text-xs mt-2 text-center ${
              stage.status === 'completed' || stage.status === 'in-progress'
                ? 'text-blue-400 font-semibold'
                : 'text-gray-400'
            }`}>
              {stage.label}
            </span>
          </div>
          {index < stages.length - 1 && (
            <div className={`h-0.5 flex-1 mx-2 ${
              stage.status === 'completed' ? 'bg-blue-600' : 'bg-gray-700'
            }`} />
          )}
        </div>
      ))}
    </div>
  )
}

// Code Block Component
function CodeBlock({ code, language = 'text' }: { code: string; language?: string }) {
  return (
    <div className="relative rounded-lg overflow-hidden">
      <div className="bg-gray-950 px-4 py-2 border-b border-gray-700">
        <span className="text-xs text-gray-400 font-mono">{language}</span>
      </div>
      <pre className="bg-gray-900 p-4 overflow-x-auto">
        <code className="text-sm font-mono text-green-400">{code}</code>
      </pre>
    </div>
  )
}

// Bug Card Component for Sidebar
function BugCard({ analysis, onClick }: { analysis: BugAnalysis; onClick: () => void }) {
  return (
    <Card
      className="bg-gray-800 border-gray-700 hover:border-gray-600 cursor-pointer transition-colors"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <span className="text-sm text-white font-medium line-clamp-1 flex-1">
            {analysis.title}
          </span>
          <SeverityBadge severity={analysis.severity} />
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Clock className="w-3 h-3" />
          {new Date(analysis.timestamp).toLocaleString()}
        </div>
      </CardContent>
    </Card>
  )
}

export default function Home() {
  // Form state
  const [bugUrl, setBugUrl] = useState('')
  const [bugDetails, setBugDetails] = useState('')

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isRouting, setIsRouting] = useState(false)
  const [triageResult, setTriageResult] = useState<BugTriageResult | null>(null)
  const [routingResult, setRoutingResult] = useState<TeamRouterResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  // UI state
  const [activeTab, setActiveTab] = useState('summary')
  const [stages, setStages] = useState<AnalysisStage[]>([
    { id: '1', label: 'Initial Triage', status: 'pending' },
    { id: '2', label: 'Deep Dive Analysis', status: 'pending' },
    { id: '3', label: 'Pattern Recognition', status: 'pending' },
    { id: '4', label: 'Validation', status: 'pending' }
  ])

  // History state
  const [analyses, setAnalyses] = useState<BugAnalysis[]>([])

  // Simulate stage progression
  const progressStages = async () => {
    const delays = [1000, 2000, 2000, 1500]
    for (let i = 0; i < stages.length; i++) {
      setStages(prev => prev.map((stage, idx) =>
        idx === i ? { ...stage, status: 'in-progress' } : stage
      ))
      await new Promise(resolve => setTimeout(resolve, delays[i]))
      setStages(prev => prev.map((stage, idx) =>
        idx === i ? { ...stage, status: 'completed' } : stage
      ))
    }
  }

  // Handle bug analysis
  const handleAnalyzeBug = async () => {
    if (!bugUrl && !bugDetails) {
      setError('Please enter a GitHub URL or bug details')
      return
    }

    setError(null)
    setIsAnalyzing(true)
    setTriageResult(null)
    setRoutingResult(null)
    setActiveTab('summary')

    // Reset stages
    setStages([
      { id: '1', label: 'Initial Triage', status: 'pending' },
      { id: '2', label: 'Deep Dive Analysis', status: 'pending' },
      { id: '3', label: 'Pattern Recognition', status: 'pending' },
      { id: '4', label: 'Validation', status: 'pending' }
    ])

    // Start stage progression
    progressStages()

    try {
      const message = bugUrl
        ? `Analyze this GitHub bug: ${bugUrl}\n\nAdditional details: ${bugDetails || 'None'}`
        : `Analyze this bug report:\n\n${bugDetails}`

      const result = await callAIAgent(message, AGENT_IDS.BUG_TRIAGE_COORDINATOR)

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as BugTriageResult
        setTriageResult(data)

        // Add to history
        const newAnalysis: BugAnalysis = {
          id: Date.now().toString(),
          title: bugUrl || bugDetails.substring(0, 50) + '...',
          severity: data.severity_level,
          timestamp: new Date().toISOString(),
          triageResult: data
        }
        setAnalyses(prev => [newAnalysis, ...prev.slice(0, 9)])
      } else {
        setError(result.error || 'Analysis failed. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Handle team routing
  const handleRouteAndNotify = async () => {
    if (!triageResult) return

    setIsRouting(true)
    setError(null)

    try {
      const message = `Route this bug to the appropriate team:\n\nSeverity: ${triageResult.severity_level}\nImpact: ${triageResult.impact_scope}\nSummary: ${triageResult.executive_summary}`

      const result = await callAIAgent(message, AGENT_IDS.TEAM_ROUTER)

      if (result.success && result.response.status === 'success') {
        const data = result.response.result as TeamRouterResult
        setRoutingResult(data)
      } else {
        setError(result.error || 'Routing failed. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsRouting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bug className="w-8 h-8 text-blue-500" />
            <h1 className="text-2xl font-bold">Bug Triage & Debugging Assistant</h1>
          </div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-green-500" />
            <span className="text-sm text-gray-400">GitHub Connected</span>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Content - 3 columns */}
          <div className="lg:col-span-3 space-y-6">
            {/* Input Panel */}
            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GitBranch className="w-5 h-5 text-blue-500" />
                  Bug Report Input
                </CardTitle>
                <CardDescription className="text-gray-400">
                  Enter a GitHub issue URL or paste bug details directly
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm text-gray-300 mb-2 block">GitHub Issue URL</label>
                  <Input
                    placeholder="https://github.com/owner/repo/issues/123"
                    value={bugUrl}
                    onChange={(e) => setBugUrl(e.target.value)}
                    className="bg-gray-900 border-gray-700 text-white"
                    disabled={isAnalyzing}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-gray-700" />
                  <span className="text-xs text-gray-500">OR</span>
                  <div className="h-px flex-1 bg-gray-700" />
                </div>

                <div>
                  <label className="text-sm text-gray-300 mb-2 block">Bug Report Details</label>
                  <Textarea
                    placeholder="Or paste bug report details here..."
                    value={bugDetails}
                    onChange={(e) => setBugDetails(e.target.value)}
                    className="bg-gray-900 border-gray-700 text-white min-h-[120px]"
                    disabled={isAnalyzing}
                  />
                </div>

                <Button
                  onClick={handleAnalyzeBug}
                  disabled={isAnalyzing || (!bugUrl && !bugDetails)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  size="lg"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Analyzing Bug...
                    </>
                  ) : (
                    <>
                      <Target className="w-4 h-4 mr-2" />
                      Analyze Bug
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Error Alert */}
            {error && (
              <Alert className="bg-red-900/20 border-red-800">
                <XCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-300 ml-2">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            {/* Analysis Progress */}
            {isAnalyzing && (
              <Card className="bg-gray-800 border-gray-700">
                <CardContent className="pt-6">
                  <ProgressStepper stages={stages} />
                </CardContent>
              </Card>
            )}

            {/* Escalation Banner */}
            {triageResult?.escalation_required && (
              <Alert className="bg-yellow-900/20 border-yellow-700">
                <AlertTriangle className="h-5 w-5 text-yellow-500" />
                <AlertDescription className="text-yellow-200 ml-2">
                  <div className="font-semibold mb-1">Escalation Required</div>
                  <div className="text-sm">{triageResult.escalation_reason}</div>
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="outline" className="border-yellow-600 text-yellow-500 hover:bg-yellow-600/10">
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" className="border-yellow-600 text-yellow-500 hover:bg-yellow-600/10">
                      Modify
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* Results Tabs */}
            {triageResult && (
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-4 bg-gray-800 border border-gray-700">
                  <TabsTrigger value="summary" className="data-[state=active]:bg-blue-600">
                    Executive Summary
                  </TabsTrigger>
                  <TabsTrigger value="technical" className="data-[state=active]:bg-blue-600">
                    Technical Deep-Dive
                  </TabsTrigger>
                  <TabsTrigger value="actions" className="data-[state=active]:bg-blue-600">
                    Action Items
                  </TabsTrigger>
                  <TabsTrigger value="history" className="data-[state=active]:bg-blue-600">
                    Historical Comparison
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: Executive Summary */}
                <TabsContent value="summary" className="mt-4">
                  <Card className="bg-gray-800 border-gray-700">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>Executive Summary</CardTitle>
                        <SeverityBadge severity={triageResult.severity_level} />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Key Metrics */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Card className="bg-gray-900 border-gray-700">
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-2xl font-bold text-white">
                                  {triageResult.severity_level.toUpperCase()}
                                </div>
                                <div className="text-xs text-gray-400 mt-1">Severity Level</div>
                              </div>
                              <AlertTriangle className={`w-8 h-8 ${severityTextColors[triageResult.severity_level]}`} />
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="bg-gray-900 border-gray-700">
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-2xl font-bold text-white">
                                  {triageResult.similar_bugs?.length || 0}
                                </div>
                                <div className="text-xs text-gray-400 mt-1">Similar Bugs</div>
                              </div>
                              <FileText className="w-8 h-8 text-blue-500" />
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="bg-gray-900 border-gray-700">
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-2xl font-bold text-white">
                                  {triageResult.action_items?.length || 0}
                                </div>
                                <div className="text-xs text-gray-400 mt-1">Action Items</div>
                              </div>
                              <CheckCircle2 className="w-8 h-8 text-green-500" />
                            </div>
                          </CardContent>
                        </Card>
                      </div>

                      {/* Impact Scope */}
                      <div>
                        <h3 className="text-sm font-semibold text-gray-400 mb-2">Impact Scope</h3>
                        <p className="text-white">{triageResult.impact_scope}</p>
                      </div>

                      <Separator className="bg-gray-700" />

                      {/* Executive Summary */}
                      <div>
                        <h3 className="text-sm font-semibold text-gray-400 mb-2">Summary</h3>
                        <p className="text-white leading-relaxed">{triageResult.executive_summary}</p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 2: Technical Deep-Dive */}
                <TabsContent value="technical" className="mt-4">
                  <Card className="bg-gray-800 border-gray-700">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Code className="w-5 h-5 text-blue-500" />
                        Technical Analysis
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div>
                        <h3 className="text-sm font-semibold text-gray-400 mb-3">Root Cause Analysis</h3>
                        <p className="text-white leading-relaxed whitespace-pre-wrap">
                          {triageResult.technical_analysis}
                        </p>
                      </div>

                      {triageResult.technical_analysis.includes('```') && (
                        <div>
                          <h3 className="text-sm font-semibold text-gray-400 mb-3">Code References</h3>
                          <CodeBlock
                            code={triageResult.technical_analysis.split('```')[1]?.trim() || 'No code snippets available'}
                            language="javascript"
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 3: Action Items */}
                <TabsContent value="actions" className="mt-4">
                  <Card className="bg-gray-800 border-gray-700">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                        Action Items
                      </CardTitle>
                      <CardDescription className="text-gray-400">
                        Prioritized tasks to resolve this bug
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {triageResult.action_items && triageResult.action_items.length > 0 ? (
                        triageResult.action_items.map((item, index) => (
                          <Card key={index} className="bg-gray-900 border-gray-700">
                            <CardContent className="pt-4">
                              <div className="flex items-start gap-3">
                                <Checkbox id={`action-${index}`} className="mt-1" />
                                <div className="flex-1">
                                  <label
                                    htmlFor={`action-${index}`}
                                    className="text-white font-medium cursor-pointer"
                                  >
                                    {item}
                                  </label>
                                  <div className="flex items-center gap-2 mt-2">
                                    <Badge variant="outline" className="text-xs border-blue-600 text-blue-400">
                                      Priority {index + 1}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))
                      ) : (
                        <p className="text-gray-400">No action items available</p>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Tab 4: Historical Comparison */}
                <TabsContent value="history" className="mt-4">
                  <Card className="bg-gray-800 border-gray-700">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-500" />
                        Similar Bugs
                      </CardTitle>
                      <CardDescription className="text-gray-400">
                        Historical bugs with similar patterns
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {triageResult.similar_bugs && triageResult.similar_bugs.length > 0 ? (
                        triageResult.similar_bugs.map((bug, index) => (
                          <Card key={index} className="bg-gray-900 border-gray-700 hover:border-gray-600 transition-colors">
                            <CardContent className="pt-4">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                  <h4 className="text-white font-medium mb-2">{bug.title}</h4>
                                  {bug.resolution_time && (
                                    <div className="flex items-center gap-2 text-sm text-gray-400">
                                      <Clock className="w-4 h-4" />
                                      Resolved in: {bug.resolution_time}
                                    </div>
                                  )}
                                  {bug.similarity_score && (
                                    <div className="mt-2">
                                      <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                                        <span>Similarity</span>
                                        <span>{(bug.similarity_score * 100).toFixed(0)}%</span>
                                      </div>
                                      <Progress value={bug.similarity_score * 100} className="h-1" />
                                    </div>
                                  )}
                                </div>
                                {bug.url && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-gray-600"
                                    onClick={() => window.open(bug.url, '_blank')}
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        ))
                      ) : (
                        <p className="text-gray-400">No similar bugs found</p>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            )}

            {/* Team Assignment Panel */}
            {triageResult && (
              <Card className="bg-gray-800 border-gray-700">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-500" />
                    Team Assignment
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    AI-recommended team member for this bug
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {routingResult ? (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm text-gray-400 mb-2 block">Assigned To</label>
                          <div className="text-lg font-semibold text-white">
                            {routingResult.assigned_to}
                          </div>
                        </div>
                        <div>
                          <label className="text-sm text-gray-400 mb-2 block">Expertise Match</label>
                          <div className="flex items-center gap-3">
                            <Progress value={routingResult.expertise_match_score * 100} className="flex-1" />
                            <span className="text-sm font-semibold text-white">
                              {(routingResult.expertise_match_score * 100).toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm text-gray-400 mb-2 block">Assignment Rationale</label>
                        <p className="text-white">{routingResult.assignment_rationale}</p>
                      </div>

                      {routingResult.github_issue_updated && (
                        <Alert className="bg-green-900/20 border-green-800">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          <AlertDescription className="text-green-300 ml-2">
                            GitHub issue has been updated with assignment
                          </AlertDescription>
                        </Alert>
                      )}
                    </>
                  ) : (
                    <Button
                      onClick={handleRouteAndNotify}
                      disabled={isRouting}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                      size="lg"
                    >
                      {isRouting ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Routing...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-2" />
                          Route & Notify Team
                        </>
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar - 1 column */}
          <div className="lg:col-span-1">
            <Card className="bg-gray-800 border-gray-700 sticky top-6">
              <CardHeader>
                <CardTitle className="text-lg">Recent Analyses</CardTitle>
                <CardDescription className="text-gray-400 text-sm">
                  Past bug triage results
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {analyses.length > 0 ? (
                  analyses.map((analysis) => (
                    <BugCard
                      key={analysis.id}
                      analysis={analysis}
                      onClick={() => {
                        if (analysis.triageResult) {
                          setTriageResult(analysis.triageResult)
                          setRoutingResult(analysis.routingResult || null)
                        }
                      }}
                    />
                  ))
                ) : (
                  <div className="text-center py-8">
                    <Bug className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                    <p className="text-sm text-gray-400">No analyses yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
