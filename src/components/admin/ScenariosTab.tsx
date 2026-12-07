import { ConsoleHero, StatStrip, ConsoleTitle } from "@/components/admin/console-ui";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import EmptyState from "@/components/premium/EmptyState";
import { ListRow, ListToolbar, StatusPill, MetaChip } from "@/components/admin/list-ui";
import ScenarioDetail from "@/components/admin/ScenarioDetail";
import { toast } from "@/hooks/use-toast";
import { BookOpen, Plus, Pencil, Trash2, FileText, Sparkles, Send, Loader2, Copy, AlertTriangle, CheckCircle2 } from "lucide-react";
import { PROBLEM_TYPES, DEFAULT_TYPE, DEFAULT_OPTIONS, suggestProblemType, joinStages, type ScenarioStage, type ProblemTypeId, type GenerationOptions } from "@/data/problemTypes";

interface Props {
  scenarios: any[];
  modules: any[];
  rooms: any[];
  courses: any[];
  institutions: any[];
  groups: any[];
  selectedCourseId: string;
  onRefresh: () => void;
  readOnly?: boolean;
}


// Converte qualquer valor devolvido pela IA em texto seguro para renderizar (objeto/lista não derrubam a tela).
const asText = (v: any): string => {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(asText).filter(Boolean).join("; ");
  if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${k}: ${asText(x)}`).join("\n");
  return String(v);
};

export default function ScenariosTab({ scenarios, modules, rooms, courses, institutions, groups, selectedCourseId, onRefresh, readOnly }: Props) {
  const { subscription, isAdmin } = useAuth();
  const canGenerateAI = subscription.aiScenarioGeneration || isAdmin;
  const [createOpen, setCreateOpen] = useState(false);
  const [scenarioTitle, setScenarioTitle] = useState("");
  const [scenarioText, setScenarioText] = useState("");
  const [scenarioModuleId, setScenarioModuleId] = useState("");
  const [scenarioMode, setScenarioMode] = useState<"manual" | "ai">("manual");
  const [aiObjectives, setAiObjectives] = useState("");
  const [generatingScenario, setGeneratingScenario] = useState(false);
  const [aiGlossary, setAiGlossary] = useState<any[]>([]);
  const [aiQuestions, setAiQuestions] = useState<string[]>([]);
  const [problemType, setProblemType] = useState<ProblemTypeId>(DEFAULT_TYPE);
  const [genOptions, setGenOptions] = useState<GenerationOptions>(DEFAULT_OPTIONS);
  const [aiTutorGuide, setAiTutorGuide] = useState<any | null>(null);
  const [aiCoverage, setAiCoverage] = useState<any[]>([]);
  const [aiQuality, setAiQuality] = useState<any | null>(null);
  const [aiDossier, setAiDossier] = useState<string | null>(null);
  const [aiStages, setAiStages] = useState<ScenarioStage[]>([]);
  const [generatedType, setGeneratedType] = useState<ProblemTypeId | null>(null);
  const suggestedType = suggestProblemType(aiObjectives);
  const selectedMeta = PROBLEM_TYPES.find((t) => t.id === problemType)!;

  const [editingScenario, setEditingScenario] = useState<any | null>(null);
  const [editScenarioTitle, setEditScenarioTitle] = useState("");
  const [editScenarioContent, setEditScenarioContent] = useState("");
  const [editScenarioModuleId, setEditScenarioModuleId] = useState("");
  const [editPatientDossier, setEditPatientDossier] = useState("");
  const [saving, setSaving] = useState(false);

  const [releaseScenarioId, setReleaseScenarioId] = useState<string | null>(null);
  const [releasingScenario, setReleasingScenario] = useState(false);
  const [releaseInstitutionId, setReleaseInstitutionId] = useState("");
  const [releaseCourseId, setReleaseCourseId] = useState("");
  const [releaseModuleId, setReleaseModuleId] = useState("");
  const [releaseGroupId, setReleaseGroupId] = useState("");
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);

  // Copy scenario dialog
  const [copyingScenario, setCopyingScenario] = useState<any | null>(null);
  const [copyTargetCourseId, setCopyTargetCourseId] = useState("");
  const [copyTargetModuleId, setCopyTargetModuleId] = useState("");

  const filteredScenarios = selectedCourseId
    ? scenarios.filter((s) => s.course_id === selectedCourseId)
    : scenarios;

  const filteredModules = selectedCourseId
    ? modules.filter((m) => m.course_id === selectedCourseId)
    : modules;

  const [viewingScenario, setViewingScenario] = useState<any | null>(null);
  const [libSearch, setLibSearch] = useState("");
  const [libModule, setLibModule] = useState("all");
  const [libSort, setLibSort] = useState("recent");
  const visibleScenarios = (() => {
    const q = libSearch.trim().toLowerCase();
    const list = filteredScenarios.filter((s) =>
      (libModule === "all" || (libModule === "none" ? !s.module_id : s.module_id === libModule)) &&
      (!q || `${s.title} ${s.content}`.toLowerCase().includes(q)));
    return libSort === "az" ? [...list].sort((x, y) => x.title.localeCompare(y.title, "pt-BR")) : list;
  })();

  const filteredRooms = selectedCourseId
    ? rooms.filter((r) => {
        // Find groups for this course
        return r.status === "active";
      })
    : rooms.filter((r) => r.status === "active");

  const saveScenario = async () => {
    if (!scenarioTitle.trim() || !scenarioText.trim()) return;
    const { error } = await supabase.from("scenarios").insert({
      title: scenarioTitle.trim(),
      content: scenarioText.trim(),
      module_id: scenarioModuleId || null,
      course_id: selectedCourseId || null,
      tutor_glossary: aiGlossary.length > 0 ? aiGlossary : null,
      tutor_questions: aiQuestions.length > 0 ? aiQuestions : null,
      ...(generatedType ? {
        problem_type: generatedType,
        generation_params: genOptions as any,
        tutor_guide: aiTutorGuide,
        objective_map: aiCoverage.length > 0 ? aiCoverage : null,
        patient_dossier: aiDossier,
        stages: (aiStages.length > 1 ? aiStages : null) as any,
      } : {}),
    });
    if (error) {
      toast({ title: "Erro", description: "Falha ao salvar cenário.", variant: "destructive" });
    } else {
      toast({ title: "Cenário salvo na biblioteca!" });
      setScenarioTitle(""); setScenarioText(""); setScenarioModuleId("");
      setAiGlossary([]); setAiQuestions([]); setAiObjectives("");
      setAiTutorGuide(null); setAiCoverage([]); setAiQuality(null); setAiDossier(null); setAiStages([]);
      setGeneratedType(null);
      onRefresh();
    }
  };

  const updateScenario = async () => {
    if (!editingScenario) return;
    setSaving(true);
    const { error } = await supabase.from("scenarios").update({
      title: editScenarioTitle.trim(),
      content: editScenarioContent.trim(),
      module_id: editScenarioModuleId || null,
      patient_dossier: editPatientDossier.trim() || null,
      // Texto editado à mão deixa de corresponder às etapas: volta a ser um cenário comum.
      ...(editingScenario.stages && editScenarioContent.trim() !== (editingScenario.content || "").trim() ? { stages: null } : {}),
    } as any).eq("id", editingScenario.id);
    if (error) {
      toast({ title: "Erro", description: "Falha ao atualizar cenário.", variant: "destructive" });
    } else {
      toast({ title: "Cenário atualizado!", description: editingScenario.stages && editScenarioContent.trim() !== (editingScenario.content || "").trim() ? "O texto foi editado, então a liberação por etapas foi desativada." : undefined });
      setEditingScenario(null);
      onRefresh();
    }
    setSaving(false);
  };

  const deleteScenario = async (id: string, title: string) => {
    if (!confirm(`Excluir cenário "${title}"?`)) return;
    const { error } = await supabase.from("scenarios").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: "Falha ao excluir cenário.", variant: "destructive" });
    } else {
      toast({ title: "Cenário excluído!" });
      onRefresh();
    }
  };

  // Computed lists for release dialog filters
  const releaseCoursesForInstitution = releaseInstitutionId
    ? courses.filter((c) => c.institution_id === releaseInstitutionId)
    : [];
  const releaseModulesForCourse = releaseCourseId
    ? modules.filter((m) => m.course_id === releaseCourseId)
    : [];
  const releaseGroupsForFilter = groups.filter((g) => {
    if (releaseCourseId && g.course_id !== releaseCourseId) return false;
    if (releaseModuleId && g.module_id !== releaseModuleId) return false;
    return true;
  });
  const releaseFilteredRooms = rooms.filter((r) => {
    if (r.status !== "active") return false;
    const group = groups.find((g) => g.id === r.group_id);
    if (!group) return false;
    if (releaseCourseId && group.course_id !== releaseCourseId) return false;
    if (releaseModuleId && group.module_id !== releaseModuleId) return false;
    if (releaseGroupId && r.group_id !== releaseGroupId) return false;
    return true;
  });

  const releaseScenarioToRooms = async (scenario: any) => {
    const targetRooms = releaseFilteredRooms.filter((r) => selectedRoomIds.includes(r.id));
    if (targetRooms.length === 0) {
      toast({ title: "Nenhuma sala selecionada", variant: "destructive" });
      return;
    }
    setReleasingScenario(true);
    try {
      const inserts = targetRooms.map((r) => ({
        room_id: r.id,
        scenario_id: scenario.id,
        scenario_content: scenario.content,
        tutor_glossary: scenario.tutor_glossary || null,
        tutor_questions: scenario.tutor_questions || null,
        ...(Array.isArray(scenario.stages) && scenario.stages.length > 1
          ? { scenario_content: joinStages(scenario.stages, 1), stages_total: scenario.stages.length, stages_released: 1 }
          : {}),
      }));
      const { error } = await (supabase as any).from("room_scenarios").insert(inserts);
      if (error) throw error;
      toast({ title: "Cenário enviado!", description: `Enviado para ${targetRooms.length} sala(s).` });
      setReleaseScenarioId(null);
      setSelectedRoomIds([]);
      onRefresh();
    } catch {
      toast({ title: "Erro", description: "Falha ao enviar cenário.", variant: "destructive" });
    }
    setReleasingScenario(false);
  };

  const copyScenarioToCourse = async () => {
    if (!copyingScenario || !copyTargetCourseId) return;
    setSaving(true);
    const { error } = await supabase.from("scenarios").insert({
      title: copyingScenario.title,
      content: copyingScenario.content,
      course_id: copyTargetCourseId,
      module_id: copyTargetModuleId || null,
      tutor_glossary: copyingScenario.tutor_glossary,
      tutor_questions: copyingScenario.tutor_questions,
      stages: copyingScenario.stages ?? null,
      problem_type: copyingScenario.problem_type ?? null,
      tutor_guide: copyingScenario.tutor_guide ?? null,
      objective_map: copyingScenario.objective_map ?? null,
      patient_dossier: copyingScenario.patient_dossier ?? null,
    } as any);
    if (error) {
      toast({ title: "Erro", description: "Falha ao copiar cenário.", variant: "destructive" });
    } else {
      const targetCourse = courses.find((c) => c.id === copyTargetCourseId);
      toast({ title: "Cenário copiado!", description: `Copiado para ${targetCourse?.name || "outro curso"}.` });
      setCopyingScenario(null);
      setCopyTargetCourseId("");
      setCopyTargetModuleId("");
      onRefresh();
    }
    setSaving(false);
  };

  if (!selectedCourseId) {
    return (
      <EmptyState icon={FileText} title="Selecione um curso" description="Escolha uma instituição e um curso acima para gerenciar os cenários." />
    );
  }

  return (
    <div className="max-w-5xl space-y-8">
      <ConsoleHero
        eyebrow={`Conteúdo PBL · ${String(filteredScenarios.length).padStart(2, "0")} cenários`}
        title={<>Biblioteca de <em className="text-primary">cenários</em>.</>}
        description="Crie problemas manualmente ou gere propostas com IA para cada módulo."
        actions={(
          <>
            <Button asChild variant="outline" className="h-11 rounded-xl px-5 font-semibold">
              <a href="/como-funciona/metodologia" target="_blank" rel="noopener noreferrer">
                <BookOpen className="mr-2 h-4 w-4" />Metodologia dos cenários
              </a>
            </Button>
            {!readOnly && (
              <Button onClick={() => setCreateOpen((v) => !v)} className="h-11 rounded-xl px-5 font-semibold">
                <Plus className="mr-2 h-4 w-4" />{createOpen ? "Fechar formulário" : "Novo cenário"}
              </Button>
            )}
          </>
        )}
      />
      <StatStrip stats={[
        { label: "Cenários", value: filteredScenarios.length },
        { label: "Módulos com cenários", value: new Set(filteredScenarios.map((x: any) => x.module_id).filter(Boolean)).size, highlight: true },
      ]} />
      {/* Create scenario */}
      {!readOnly && createOpen && (
      <div className="card-premium p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Plus className="h-4 w-4" /></div>
          <h3 className="font-display text-lg font-semibold text-foreground">Criar Problema</h3>
        </div>
        <div className="flex gap-2 mb-4">
          <Button variant={scenarioMode === "manual" ? "default" : "outline"} size="sm" onClick={() => setScenarioMode("manual")}>
            <Pencil className="mr-2 h-4 w-4" /> Inserir Manualmente
          </Button>
          {canGenerateAI && (
            <Button variant={scenarioMode === "ai" ? "default" : "outline"} size="sm" onClick={() => setScenarioMode("ai")}>
              <Sparkles className="mr-2 h-4 w-4" /> Gerar com IA
            </Button>
          )}
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Título do Cenário</Label>
              <Input placeholder="Ex: Caso Hipertensão Arterial" value={scenarioTitle} onChange={(e) => setScenarioTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Módulo</Label>
              <Select value={scenarioModuleId} onValueChange={setScenarioModuleId}>
                <SelectTrigger><SelectValue placeholder="Associar a um módulo (opcional)" /></SelectTrigger>
                <SelectContent>
                  {filteredModules.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {scenarioMode === "manual" ? (
            <>
              <div className="space-y-2">
                <Label>Texto do Problema</Label>
                <Textarea
                  placeholder="Cole ou escreva o problema aqui..."
                  value={scenarioText}
                  onChange={(e) => setScenarioText(e.target.value)}
                  className="min-h-[200px]"
                />
              </div>
              <div className="space-y-2">
                <Label>Termos Desconhecidos</Label>
                <Textarea
                  placeholder={"Insira um termo por linha no formato:\nTermo: Definição\n\nEx:\nHipertensão: Pressão arterial elevada\nDispneia: Dificuldade respiratória"}
                  value={aiGlossary.map((g: any) => `${g.term}: ${g.definition}`).join("\n")}
                  onChange={(e) => {
                    const lines = e.target.value.split("\n").filter((l) => l.trim());
                    setAiGlossary(lines.map((line) => {
                      const [term, ...rest] = line.split(":");
                      return { term: term?.trim() || "", definition: rest.join(":").trim() };
                    }));
                  }}
                  className="min-h-[100px]"
                />
              </div>
              <div className="space-y-2">
                <Label>Perguntas para o tutor</Label>
                <Textarea
                  placeholder={"Insira uma pergunta por linha.\n\nEx:\nQuais fatores de risco estão presentes?\nComo os sintomas se relacionam?"}
                  value={aiQuestions.join("\n")}
                  onChange={(e) => {
                    setAiQuestions(e.target.value.split("\n").filter((l) => l.trim()));
                  }}
                  className="min-h-[100px]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Objetivos de Aprendizagem</Label>
                <Textarea
                  placeholder="Liste os objetivos de aprendizagem, um por linha..."
                  value={aiObjectives}
                  onChange={(e) => setAiObjectives(e.target.value)}
                  className="min-h-[120px]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Label>Tipo de problema</Label>
                    <a href="/como-funciona/metodologia" target="_blank" rel="noopener noreferrer"
                      className="text-xs text-primary underline-offset-2 hover:underline">
                      Como os problemas são gerados
                    </a>
                  </div>
                  {suggestedType && suggestedType !== problemType && (
                    <button type="button" className="text-xs text-primary underline-offset-2 hover:underline"
                      onClick={() => { setProblemType(suggestedType); }}>
                      Sugestão pelos objetivos: {PROBLEM_TYPES.find((t) => t.id === suggestedType)?.name}
                    </button>
                  )}
                </div>
                <div role="radiogroup" aria-label="Tipo de problema" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {PROBLEM_TYPES.map((t) => (
                    <button key={t.id} type="button" role="radio" aria-checked={problemType === t.id}
                      onClick={() => { setProblemType(t.id); }}
                      className={`rounded-xl border p-3 text-left transition-colors ${problemType === t.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50"}`}>
                      <span className="block text-sm font-medium text-foreground">{t.name}</span>
                      <span className="block text-xs text-muted-foreground">{t.short}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground"><strong>Quando usar:</strong> {selectedMeta.useWhen} <strong>Evita:</strong> {selectedMeta.avoid}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Nível</Label>
                  <Select value={genOptions.level} onValueChange={(v) => setGenOptions({ ...genOptions, level: v as GenerationOptions["level"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ciclo_basico">1º-2º ano (básico)</SelectItem>
                      <SelectItem value="intermediario">3º-4º ano</SelectItem>
                      <SelectItem value="internato">Internato / estágio</SelectItem>
                      <SelectItem value="pos">Pós-graduação</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Cenário de prática</Label>
                  <Select value={genOptions.setting || "auto"} onValueChange={(v) => setGenOptions({ ...genOptions, setting: (v === "auto" ? "" : v) as GenerationOptions["setting"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Automático</SelectItem>
                      <SelectItem value="hospital">Hospital</SelectItem>
                      <SelectItem value="aps">Atenção primária</SelectItem>
                      <SelectItem value="comunitaria">Farmácia comunitária</SelectItem>
                      <SelectItem value="laboratorio">Laboratório / pesquisa</SelectItem>
                      <SelectItem value="gestao">Gestão / serviço</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Abertura</Label>
                  <Select value={genOptions.openness} onValueChange={(v) => setGenOptions({ ...genOptions, openness: v as GenerationOptions["openness"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="structured">Estruturado</SelectItem>
                      <SelectItem value="semi">Semiaberto</SelectItem>
                      <SelectItem value="open">Aberto</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tamanho</Label>
                  <Select value={genOptions.length} onValueChange={(v) => setGenOptions({ ...genOptions, length: v as GenerationOptions["length"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="short">Curto (~150 palavras)</SelectItem>
                      <SelectItem value="medium">Médio (~300)</SelectItem>
                      <SelectItem value="long">Longo (~500)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {problemType === "staged" && (
                  <div className="space-y-1">
                    <Label className="text-xs">Etapas</Label>
                    <Select value={String(genOptions.stages > 1 ? genOptions.stages : 3)} onValueChange={(v) => setGenOptions({ ...genOptions, stages: Number(v) })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2">2 etapas</SelectItem>
                        <SelectItem value="3">3 etapas</SelectItem>
                        <SelectItem value="4">4 etapas</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2 text-sm">
                {selectedMeta.hasPatient && (
                  <label className="flex items-center gap-2">
                    <Checkbox checked={genOptions.extras.includes("patient_dossier")}
                      onCheckedChange={(c) => setGenOptions({ ...genOptions, extras: c ? [...genOptions.extras, "patient_dossier"] : genOptions.extras.filter((x) => x !== "patient_dossier") })} />
                    Gerar dossiê oculto do paciente (simulador de IA)
                  </label>
                )}
                <label className="flex items-center gap-2">
                  <Checkbox checked={genOptions.review_pass}
                    onCheckedChange={(c) => setGenOptions({ ...genOptions, review_pass: !!c })} />
                  Revisão automática de qualidade (recomendado)
                </label>
              </div>

              <Button
                onClick={async () => {
                  if (!aiObjectives.trim()) return;
                  setGeneratingScenario(true);
                  try {
                    // Determine institution_id from the selected course
                    const selectedCourse = courses.find((c) => c.id === selectedCourseId);
                    const instId = selectedCourse?.institution_id || institutions[0]?.id || null;

                    const opts = { ...genOptions, stages: problemType === "staged" ? (genOptions.stages > 1 ? genOptions.stages : 3) : 1 };
                    const { data, error } = await supabase.functions.invoke("generate-scenario", {
                      body: { objectives: aiObjectives, institution_id: instId, problem_type: problemType, options: opts },
                    });
                    if (error) {
                      // supabase.functions.invoke wraps non-2xx as error; try to parse the body
                      let msg = "Falha ao gerar cenário.";
                      if (data?.error) msg = data.error;
                      else if (error.message) msg = error.message;
                      toast({ title: "Erro", description: msg, variant: "destructive" });
                    } else if (data?.error) {
                      toast({ title: "Erro", description: data.error, variant: "destructive" });
                    } else {
                      const stages: { label: string; text: string }[] = Array.isArray(data.stages) ? data.stages : [];
                      // O texto da biblioteca traz todas as etapas; na sala elas são liberadas uma a uma.
                      setAiStages(stages.length > 1 ? stages : []);
                      setScenarioText(stages.length > 1 ? joinStages(stages) : (data.scenario || ""));
                      if (data.title && !scenarioTitle.trim()) setScenarioTitle(data.title);
                      setAiGlossary(Array.isArray(data.glossary) ? data.glossary : []);
                      setAiQuestions(Array.isArray(data.questions) ? data.questions : []);
                      setAiTutorGuide(data.tutor_guide || null);
                      setAiCoverage(Array.isArray(data.coverage) ? data.coverage : []);
                      setAiQuality(data.quality_report || null);
                      setAiDossier(data.patient_dossier || null);
                      setGeneratedType(problemType);
                      toast({ title: "Problema gerado!", description: "Revise o texto antes de salvar." });
                    }
                  } catch {
                    toast({ title: "Erro", description: "Falha ao gerar cenário.", variant: "destructive" });
                  }
                  setGeneratingScenario(false);
                }}
                disabled={generatingScenario || !aiObjectives.trim()}
              >
                {generatingScenario ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Gerando...</>
                ) : (
                  <><Sparkles className="mr-2 h-4 w-4" /> Gerar Problema</>
                )}
              </Button>
              {scenarioText && (
                <div className="space-y-2">
                  <Label>Problema gerado (editável)</Label>
                  <Textarea value={scenarioText} onChange={(e) => setScenarioText(e.target.value)} className="min-h-[200px]" />
                </div>
              )}
            </>
          )}

          {generatedType && aiQuality && (
            <div className={`rounded-xl border p-4 ${aiQuality.passed ? "border-success/30 bg-success/10" : "border-warning/40 bg-warning/10"}`}>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                {aiQuality.passed ? <CheckCircle2 className="h-4 w-4 text-success" /> : <AlertTriangle className="h-4 w-4 text-warning" />}
                Revisão automática{aiQuality.regenerated ? " (texto regenerado uma vez)" : ""}
              </h4>
              {(aiQuality.flags || []).length === 0 ? (
                <p className="text-xs text-foreground/70">Nenhum problema encontrado. A revisão não substitui a conferência do conteúdo técnico por você.</p>
              ) : (
                <ul className="list-disc list-inside space-y-1">
                  {aiQuality.flags.map((f: any, i: number) => (
                    <li key={i} className="text-xs text-foreground/70"><strong>{asText(f.check)}</strong> ({asText(f.severity)}): {asText(f.detail)}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {generatedType && aiCoverage.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <h4 className="mb-2 text-sm font-semibold text-foreground">🎯 Cobertura dos objetivos</h4>
              <ul className="space-y-1">
                {aiCoverage.map((c: any, i: number) => (
                  <li key={i} className="text-xs text-foreground/70"><strong>Objetivo {c.objective_index}:</strong> {asText(c.where_in_text)}</li>
                ))}
              </ul>
            </div>
          )}
          {generatedType && aiTutorGuide && (
            <details className="rounded-xl border border-border bg-muted/30 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-foreground">🧭 Guia do tutor (oculto do aluno)</summary>
              <div className="mt-3 space-y-3 text-xs text-foreground/70">
                {(aiTutorGuide.expected_learning_issues || []).length > 0 && (
                  <div><strong>Questões de aprendizagem esperadas</strong>
                    <ul className="list-disc list-inside">{aiTutorGuide.expected_learning_issues.map((q: any, i: number) => <li key={i}>{asText(q.issue)}{q.objective_index ? ` (obj. ${q.objective_index})` : ""}</li>)}</ul></div>
                )}
                {(aiTutorGuide.key_cues || []).length > 0 && (
                  <div><strong>Pistas-chave</strong>
                    <ul className="list-disc list-inside">{aiTutorGuide.key_cues.map((q: any, i: number) => <li key={i}>{asText(q.cue)}: {asText(q.why_it_matters)}</li>)}</ul></div>
                )}
                {(aiTutorGuide.likely_hypotheses || []).length > 0 && (
                  <div><strong>Hipóteses prováveis</strong>
                    <ul className="list-disc list-inside">{aiTutorGuide.likely_hypotheses.map((q: any, i: number) => <li key={i}>{asText(q)}</li>)}</ul></div>
                )}
                {(aiTutorGuide.pitfalls || []).length > 0 && (
                  <div><strong>Armadilhas</strong>
                    <ul className="list-disc list-inside">{aiTutorGuide.pitfalls.map((q: any, i: number) => <li key={i}>{asText(q)}</li>)}</ul></div>
                )}
              </div>
            </details>
          )}
          {generatedType && aiDossier && (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <h4 className="mb-2 text-sm font-semibold text-foreground">🔒 Dossiê oculto do paciente</h4>
              <p className="whitespace-pre-wrap text-xs text-foreground/70">{asText(aiDossier)}</p>
            </div>
          )}

          {aiGlossary.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <h4 className="mb-2 text-sm font-semibold text-foreground">📖 Termos desconhecidos</h4>
              <div className="space-y-1">
                {aiGlossary.map((g: any, i: number) => (
                  <p key={i} className="text-xs text-foreground/70"><strong>{asText(g.term)}:</strong> {asText(g.definition)}</p>
                ))}
              </div>
            </div>
          )}
          {aiQuestions.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <h4 className="mb-2 text-sm font-semibold text-foreground">❓ Perguntas para o tutor</h4>
              <ol className="list-decimal list-inside space-y-1">
                {aiQuestions.map((q: any, i: number) => (
                  <li key={i} className="text-xs text-foreground/70">{asText(q)}</li>
                ))}
              </ol>
            </div>
          )}

          <Button onClick={saveScenario} disabled={!scenarioTitle.trim() || !scenarioText.trim()}>
            <Plus className="mr-2 h-4 w-4" /> Salvar Cenário na Biblioteca
          </Button>
        </div>
      </div>
      )}

      {/* Scenario library */}
      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h3 className="font-serif text-3xl leading-none text-foreground">Todos os cenários</h3>
          <span className="eyebrow">{filteredScenarios.length} {filteredScenarios.length === 1 ? "registro" : "registros"}</span>
        </div>
        {filteredScenarios.length === 0 ? (
          <EmptyState icon={FileText} title="Nenhum cenário neste curso" description="Use o botão Novo cenário para criar um problema manualmente ou gerar um com IA." />
        ) : (
          <>
            <ListToolbar
              search={libSearch} onSearch={setLibSearch} placeholder="Buscar cenário por título ou texto"
              filters={[
                { label: "Módulo", value: libModule, onChange: setLibModule, options: [{ value: "all", label: "Todos os módulos" }, { value: "none", label: "Sem módulo" }, ...filteredModules.map((m) => ({ value: m.id, label: m.name }))] },
                { label: "Ordenação", value: libSort, onChange: setLibSort, options: [{ value: "recent", label: "Mais recentes" }, { value: "az", label: "Título (A–Z)" }] },
              ]}
            />
            {visibleScenarios.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhum cenário corresponde à busca ou ao filtro.</p>
            ) : (
              <div className="space-y-3">
                {visibleScenarios.map((s) => {
                  const modName = (s.modules as any)?.name as string | undefined;
                  return (
                    <ListRow
                      key={s.id}
                      menuLabel={s.title}
                      onTitleClick={() => setViewingScenario(s)}
                      icon={<FileText className="h-5 w-5" />}
                      status={modName ? <StatusPill tone="muted">{modName}</StatusPill> : <StatusPill tone="warning">Sem módulo</StatusPill>}
                      title={s.title}
                      subtitle={s.content}
                      meta={<>
                        <MetaChip>{s.content.length} caracteres</MetaChip>
                        {s.tutor_glossary && <MetaChip tone="success">Glossário</MetaChip>}
                        {s.tutor_questions && <MetaChip tone="success">Perguntas</MetaChip>}
                        {s.patient_dossier && <MetaChip tone="success">Dossiê</MetaChip>}
                      </>}
                      primary={!readOnly && (
                        <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setReleaseScenarioId(s.id)}>
                          <Send className="mr-1.5 h-3.5 w-3.5" /> Liberar
                        </Button>
                      )}
                      actions={readOnly ? [] : [
                        { label: "Editar", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => { setEditingScenario(s); setEditScenarioTitle(s.title); setEditScenarioContent(s.content); setEditScenarioModuleId(s.module_id || ""); setEditPatientDossier(s.patient_dossier || ""); } },
                        { label: "Copiar para outro curso", icon: <Copy className="h-3.5 w-3.5" />, onClick: () => { setCopyingScenario(s); setCopyTargetCourseId(""); setCopyTargetModuleId(""); } },
                        { label: "Excluir", icon: <Trash2 className="h-3.5 w-3.5" />, destructive: true, separatorBefore: true, onClick: () => deleteScenario(s.id, s.title) },
                      ]}
                    />
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <ScenarioDetail scenario={viewingScenario} moduleName={(viewingScenario?.modules as any)?.name} onClose={() => setViewingScenario(null)} />

      {/* Edit Scenario Dialog */}
      <Dialog open={!!editingScenario} onOpenChange={(open) => !open && setEditingScenario(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Editar Cenário</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Título</Label>
                <Input value={editScenarioTitle} onChange={(e) => setEditScenarioTitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Módulo</Label>
                <Select value={editScenarioModuleId} onValueChange={setEditScenarioModuleId}>
                  <SelectTrigger><SelectValue placeholder="Selecionar módulo (opcional)" /></SelectTrigger>
                  <SelectContent>
                    {filteredModules.map((m) => (
                      <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Conteúdo</Label>
              <Textarea value={editScenarioContent} onChange={(e) => setEditScenarioContent(e.target.value)} className="min-h-[200px]" />
            </div>
            <div className="space-y-2">
              <Label>Dossiê Oculto do Paciente (Simulador IA)</Label>
              <p className="text-xs text-muted-foreground">Informações que só a IA-paciente conhece e revela conforme alunos perguntam: histórico, sintomas detalhados, hábitos, exames prévios, contexto psicossocial. Em branco = simulador desabilitado para uso clínico estruturado.</p>
              <Textarea
                value={editPatientDossier}
                onChange={(e) => setEditPatientDossier(e.target.value)}
                placeholder="Ex: João, 58 anos, dor torácica há 3 dias, tabagista 30 anos, HAS, pai faleceu de IAM aos 60..."
                className="min-h-[140px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingScenario(null)}>Cancelar</Button>
            <Button onClick={updateScenario} disabled={saving || !editScenarioTitle.trim() || !editScenarioContent.trim()}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Release Scenario Dialog */}
      <Dialog open={!!releaseScenarioId} onOpenChange={(open) => {
        if (!open) {
          setReleaseScenarioId(null);
          setReleaseInstitutionId("");
          setReleaseCourseId("");
          setReleaseModuleId("");
          setReleaseGroupId("");
          setSelectedRoomIds([]);
        }
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Enviar Cenário para Salas</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            Filtre por instituição, curso, módulo e turma para selecionar as salas. O cenário será adicionado à lista de cenários disponíveis em cada sala.
          </p>
          <div className="space-y-3 my-2">
            <div className="space-y-1">
              <Label className="text-xs">Instituição</Label>
              <Select value={releaseInstitutionId} onValueChange={(val) => {
                setReleaseInstitutionId(val);
                setReleaseCourseId("");
                setReleaseModuleId("");
                setReleaseGroupId("");
                setSelectedRoomIds([]);
              }}>
                <SelectTrigger><SelectValue placeholder="Todas as instituições" /></SelectTrigger>
                <SelectContent>
                  {institutions.map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {releaseInstitutionId && (
              <div className="space-y-1">
                <Label className="text-xs">Curso</Label>
                <Select value={releaseCourseId} onValueChange={(val) => {
                  setReleaseCourseId(val);
                  setReleaseModuleId("");
                  setReleaseGroupId("");
                  setSelectedRoomIds([]);
                }}>
                  <SelectTrigger><SelectValue placeholder="Todos os cursos" /></SelectTrigger>
                  <SelectContent>
                    {releaseCoursesForInstitution.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {releaseCourseId && (
              <div className="space-y-1">
                <Label className="text-xs">Módulo</Label>
                <Select value={releaseModuleId} onValueChange={(val) => {
                  setReleaseModuleId(val);
                  setReleaseGroupId("");
                  setSelectedRoomIds([]);
                }}>
                  <SelectTrigger><SelectValue placeholder="Todos os módulos" /></SelectTrigger>
                  <SelectContent>
                    {releaseModulesForCourse.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum módulo neste curso</div>
                    ) : (
                      releaseModulesForCourse.map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
            {releaseCourseId && (
              <div className="space-y-1">
                <Label className="text-xs">Turma</Label>
                <Select value={releaseGroupId} onValueChange={(val) => {
                  setReleaseGroupId(val);
                  setSelectedRoomIds([]);
                }}>
                  <SelectTrigger><SelectValue placeholder="Todas as turmas" /></SelectTrigger>
                  <SelectContent>
                    {releaseGroupsForFilter.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">Nenhuma turma encontrada</div>
                    ) : (
                      releaseGroupsForFilter.map((g) => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {releaseFilteredRooms.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Salas ({releaseFilteredRooms.length})</Label>
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => {
                  if (selectedRoomIds.length === releaseFilteredRooms.length) {
                    setSelectedRoomIds([]);
                  } else {
                    setSelectedRoomIds(releaseFilteredRooms.map((r) => r.id));
                  }
                }}>
                  {selectedRoomIds.length === releaseFilteredRooms.length ? "Desmarcar todas" : "Selecionar todas"}
                </Button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {releaseFilteredRooms.map((r) => (
                  <label key={r.id} className="flex items-center gap-3 rounded-xl border border-border px-4 py-2 cursor-pointer hover:bg-muted/50">
                    <Checkbox
                      checked={selectedRoomIds.includes(r.id)}
                      onCheckedChange={(checked) => {
                        setSelectedRoomIds((prev) =>
                          checked ? [...prev, r.id] : prev.filter((id) => id !== r.id)
                        );
                      }}
                    />
                    <span className="text-sm text-foreground flex-1">{r.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {releaseInstitutionId && releaseFilteredRooms.length === 0 && (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma sala ativa encontrada com os filtros selecionados.</p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseScenarioId(null)}>Cancelar</Button>
            <Button
              onClick={() => {
                const sc = scenarios.find((s) => s.id === releaseScenarioId);
                if (sc) releaseScenarioToRooms(sc);
              }}
              disabled={releasingScenario || selectedRoomIds.length === 0}
            >
              {releasingScenario ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Enviando...</> : <><Send className="mr-2 h-4 w-4" /> Enviar Cenário ({selectedRoomIds.length})</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Copy Scenario Dialog */}
      <Dialog open={!!copyingScenario} onOpenChange={(open) => !open && setCopyingScenario(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Copiar Cenário para Outro Curso</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground mb-4">
            Uma cópia independente do cenário <strong>"{copyingScenario?.title}"</strong> será criada no curso de destino.
          </p>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Curso de Destino</Label>
              <Select value={copyTargetCourseId} onValueChange={(val) => { setCopyTargetCourseId(val); setCopyTargetModuleId(""); }}>
                <SelectTrigger><SelectValue placeholder="Selecionar curso" /></SelectTrigger>
                <SelectContent>
                  {courses.filter((c) => c.id !== selectedCourseId).map((c) => {
                    const inst = institutions.find((i) => i.id === c.institution_id);
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {inst ? `(${inst.name})` : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            {copyTargetCourseId && (
              <div className="space-y-2">
                <Label>Módulo de Destino</Label>
                <Select value={copyTargetModuleId} onValueChange={setCopyTargetModuleId}>
                  <SelectTrigger><SelectValue placeholder="Selecionar módulo (opcional)" /></SelectTrigger>
                  <SelectContent>
                    {modules.filter((m) => m.course_id === copyTargetCourseId).length === 0 ? (
                      <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum módulo neste curso</div>
                    ) : (
                      modules.filter((m) => m.course_id === copyTargetCourseId).map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCopyingScenario(null)}>Cancelar</Button>
            <Button onClick={copyScenarioToCourse} disabled={saving || !copyTargetCourseId}>
              {saving ? "Copiando..." : <><Copy className="mr-2 h-4 w-4" /> Copiar Cenário</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
