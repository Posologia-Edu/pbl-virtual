import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, BookOpen, ChevronRight } from "lucide-react";

interface Props {
  institutions: any[];
  courses: any[];
  selectedInstitutionId: string;
  selectedCourseId: string;
  onInstitutionChange: (id: string) => void;
  onCourseChange: (id: string) => void;
  lockInstitution?: boolean;
}

export default function CourseContextSelector({
  institutions,
  courses,
  selectedInstitutionId,
  selectedCourseId,
  onInstitutionChange,
  onCourseChange,
  lockInstitution,
}: Props) {
  const filteredCourses = selectedInstitutionId
    ? courses.filter((c) => c.institution_id === selectedInstitutionId)
    : courses;

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-card/60 p-2 pl-4 shadow-soft">
      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Contexto</span>
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />
        {lockInstitution && selectedInstitutionId ? (
          <div className="flex h-9 min-w-[200px] items-center rounded-xl border border-border/60 bg-background/40 px-3 text-sm font-medium text-foreground">
            {institutions.find((i) => i.id === selectedInstitutionId)?.name || "Carregando..."}
          </div>
        ) : (
          <Select value={selectedInstitutionId} onValueChange={(v) => { onInstitutionChange(v); onCourseChange(""); }}>
            <SelectTrigger aria-label="Instituição" className="h-9 w-[220px] rounded-xl border-border/60 bg-background/40">
              <SelectValue placeholder="Selecionar instituição" />
            </SelectTrigger>
            <SelectContent>
              {institutions.map((i) => (
                <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      {selectedInstitutionId && (
        <>
          <ChevronRight className="h-4 w-4 text-muted-foreground/60" aria-hidden />
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden />
            <Select value={selectedCourseId} onValueChange={onCourseChange}>
              <SelectTrigger aria-label="Curso" className="h-9 w-[220px] rounded-xl border-border/60 bg-background/40">
                <SelectValue placeholder="Selecionar curso" />
              </SelectTrigger>
              <SelectContent>
                {filteredCourses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}
      {!selectedInstitutionId && (
        <p className="text-xs text-muted-foreground">Selecione uma instituição e curso para gerenciar os dados vinculados.</p>
      )}
    </div>
  );
}
