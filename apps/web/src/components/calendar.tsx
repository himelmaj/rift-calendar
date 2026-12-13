"use client";

import type { AppRouter } from "@clr/api/routers/index";
import { Button } from "@clr/ui/components/button";
import { Checkbox } from "@clr/ui/components/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@clr/ui/components/dialog";
import { Input } from "@clr/ui/components/input";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "@clr/ui/components/popover";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@clr/ui/components/select";
import { Skeleton } from "@clr/ui/components/skeleton";
import { cn } from "@clr/ui/lib/utils";
import {
	CaretLeftIcon,
	CaretRightIcon,
	FunnelIcon,
	GlobeIcon,
	StarIcon,
} from "@phosphor-icons/react/dist/ssr";
import { useQuery } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { useState, useSyncExternalStore } from "react";
import {
	calendarDays,
	dateInZone,
	dayCaption,
	dayLabel,
	monthLabel,
	monthName,
	moveMonth,
	offsetDay,
	timeInZone,
} from "@/lib/calendar-dates";
import { useFavorites } from "@/lib/use-favorites";
import { useTRPC } from "@/utils/trpc";

type Snapshot = inferRouterOutputs<AppRouter>["calendar"]["snapshot"];
type Match = Snapshot["matches"][number];
type CalendarEvent = Snapshot["events"][number];
type Team = Snapshot["teams"][number];
type Competition = Snapshot["competitions"][number];

const weekdays = [
	["Lun", "Lunes"],
	["Mar", "Martes"],
	["Mié", "Miércoles"],
	["Jue", "Jueves"],
	["Vie", "Viernes"],
	["Sáb", "Sábado"],
	["Dom", "Domingo"],
];
const competitionTypes = {
	league: "Liga",
	international: "Internacional",
	offseason: "Fuera de temporada",
};
const statusLabels = {
	completed: "Finalizado",
	postponed: "Aplazado",
	cancelled: "Cancelado",
	scheduled: "Programado",
};
const noSubscription = () => () => {};

function deviceZone() {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function findToday() {
	return dateInZone(new Date(), deviceZone());
}

function searchKey(value: string) {
	return value
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();
}

function CompetitionDot({
	type,
	neutral = false,
	className,
}: {
	type?: string;
	neutral?: boolean;
	className?: string;
}) {
	const useEventColor = !neutral && Boolean(type);
	return (
		<span
			data-type={useEventColor ? type : undefined}
			aria-hidden="true"
			className={cn(
				"size-1.5 shrink-0 rounded-full",
				useEventColor ? "bg-(--event-color)" : "bg-current",
				className,
			)}
		/>
	);
}

function TeamCode({ code }: { code: string }) {
	return (
		<span className="font-areal-mono border-border text-muted-foreground inline-flex min-w-10 shrink-0 items-center justify-center border px-1.5 py-0.5 text-[11px] leading-none">
			{code.slice(0, 4)}
		</span>
	);
}

function TeamPicker({
	teams,
	favorites,
}: {
	teams: Team[];
	favorites: ReturnType<typeof useFavorites>;
}) {
	const [search, setSearch] = useState("");
	const selectedTeamIds = new Set(favorites.ids);
	const term = searchKey(search.trim());
	const filtered = teams
		.filter((team) =>
			searchKey(
				`${team.name} ${team.code} ${team.region} ${team.aliases?.join(" ") ?? ""}`,
			).includes(term),
		)
		.sort((a, b) => a.name.localeCompare(b.name, "es"));

	return (
		<Dialog>
			<DialogTrigger render={<Button variant="outline" />}>
				<StarIcon data-icon="inline-start" />
				<span>Equipos</span>
				{favorites.ids.length > 0 && (
					<span className="font-areal-mono text-muted-foreground text-xs">
						{favorites.ids.length}
					</span>
				)}
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Equipos favoritos</DialogTitle>
					<DialogDescription>
						Selecciona los equipos que quieres seguir.
					</DialogDescription>
				</DialogHeader>
				<Input
					aria-label="Buscar equipos"
					placeholder="Nombre, siglas o región"
					value={search}
					onChange={(event) => setSearch(event.target.value)}
				/>
				{favorites.error && (
					<p role="status" className="text-destructive text-sm">
						No se pudieron sincronizar tus equipos.
					</p>
				)}
				<div className="divide-border border-border max-h-[min(50dvh,22rem)] divide-y overflow-y-auto border-t">
					{filtered.map((team) => (
						<label
							className="hover:bg-muted/60 flex cursor-pointer items-center gap-3 px-1 py-2.5 text-sm transition-colors"
							key={team.id}
							htmlFor={`favorite-${team.id}`}
						>
							<TeamCode code={team.code} />
							<span className="min-w-0 flex-1">
								<span className="text-foreground block truncate font-medium">
									{team.name}
								</span>
								<span className="text-muted-foreground text-xs">
									{team.region}
								</span>
							</span>
							<Checkbox
								id={`favorite-${team.id}`}
								checked={selectedTeamIds.has(team.id)}
								disabled={favorites.busy}
								onCheckedChange={() => favorites.toggle(team.id)}
							/>
						</label>
					))}
					{!filtered.length && (
						<p className="text-muted-foreground py-6 text-center text-sm">
							No encontramos equipos.
						</p>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}

function MatchDetails({
	match,
	competition,
	home,
	away,
	time,
	trigger,
}: {
	match: Match;
	competition?: Competition;
	home?: Team;
	away?: Team;
	time: string;
	trigger: React.ReactElement;
}) {
	return (
		<Dialog>
			<DialogTrigger render={trigger} />
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{home?.name ?? "Por confirmar"} vs. {away?.name ?? "Por confirmar"}
					</DialogTitle>
					<DialogDescription className="flex items-center gap-2">
						<CompetitionDot type={competition?.type} />
						<span>
							{competition?.name ?? "Competición"} ·{" "}
							<span className="font-areal-mono">{time}</span>
						</span>
					</DialogDescription>
				</DialogHeader>
				<p className="text-muted-foreground text-sm">
					{statusLabels[match.status]}
					{match.format ? ` · ${match.format}` : ""}
				</p>
				{(match.streamUrl || match.sourceUrl) && (
					<div className="border-border flex flex-wrap gap-4 border-t pt-4 text-sm">
						{match.streamUrl && (
							<a
								className="text-foreground underline underline-offset-4 transition-opacity hover:opacity-75"
								href={match.streamUrl}
								target="_blank"
								rel="noreferrer"
							>
								Ver retransmisión
							</a>
						)}
						{match.sourceUrl && (
							<a
								className="text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors"
								href={match.sourceUrl}
								target="_blank"
								rel="noreferrer"
							>
								Fuente del partido
							</a>
						)}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

function EventDetails({
	event,
	trigger,
}: {
	event: CalendarEvent;
	trigger: React.ReactElement;
}) {
	return (
		<Dialog>
			<DialogTrigger render={trigger} />
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{event.name}</DialogTitle>
					<DialogDescription>
						{dayLabel(event.startDate)}
						{event.startDate !== event.endDate &&
							` al ${dayLabel(event.endDate)}`}
					</DialogDescription>
				</DialogHeader>
				<p className="text-muted-foreground text-sm">
					Programación de partidos por confirmar.
				</p>
				{event.sourceUrl && (
					<div className="border-border border-t pt-4">
						<a
							className="text-foreground text-sm underline underline-offset-4 transition-opacity hover:opacity-75"
							href={event.sourceUrl}
							target="_blank"
							rel="noreferrer"
						>
							Fuente del evento
						</a>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

function CoverageDialog({ snapshot }: { snapshot: Snapshot }) {
	return (
		<Dialog>
			<DialogTrigger
				render={
					<button
						type="button"
						className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4 transition-colors"
					/>
				}
			>
				Cobertura
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Cobertura</DialogTitle>
					<DialogDescription>
						{snapshot.source === "demo"
							? "Competiciones incluidas en la demostración."
							: "Competiciones incluidas en el calendario."}
					</DialogDescription>
				</DialogHeader>
				<ul className="divide-border border-border max-h-[min(50dvh,22rem)] divide-y overflow-y-auto border-t">
					{snapshot.competitions.map((entry) => (
						<li
							className="flex items-center justify-between gap-4 py-2.5 text-sm"
							key={entry.id}
						>
							<span className="text-foreground font-medium">{entry.name}</span>
							<span className="text-muted-foreground text-right text-xs">
								{entry.region} ·{" "}
								{entry.coverage === "published"
									? "Publicado"
									: "Calendario pendiente"}
							</span>
						</li>
					))}
				</ul>
			</DialogContent>
		</Dialog>
	);
}

function FilterSelect({
	label,
	value,
	onChange,
	options,
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	options: { value: string; label: string }[];
}) {
	return (
		<div className="grid gap-1.5">
			<span className="text-muted-foreground text-xs">{label}</span>
			<Select
				items={options}
				value={value}
				onValueChange={(next) => onChange(next ?? "")}
			>
				<SelectTrigger className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectGroup>
						{options.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
		</div>
	);
}

type Filters = { region: string; competitionId: string; type: string };
type View = "all" | "favorites";
const emptyFilters: Filters = { region: "", competitionId: "", type: "" };

function calendarEntries(
	snapshot: Snapshot | undefined,
	filters: Filters,
	view: View,
	favoriteIds: string[],
	zone: string,
) {
	const teams = new Map(snapshot?.teams.map((team) => [team.id, team]));
	const competitions = new Map(
		snapshot?.competitions.map((item) => [item.id, item]),
	);
	const followed = new Set(favoriteIds);
	const fullTime = (match: Match) =>
		match.startTime
			? timeInZone(new Date(match.startTime), zone)
			: "Hora por confirmar";
	function passesFilters(id: string) {
		const competition = competitions.get(id);
		return (
			(!filters.region || competition?.region === filters.region) &&
			(!filters.competitionId || id === filters.competitionId) &&
			(!filters.type || competition?.type === filters.type)
		);
	}
	const dayMatches = new Map<string, Match[]>();
	for (const match of snapshot?.matches ?? []) {
		if (!passesFilters(match.competitionId)) continue;
		if (
			view === "favorites" &&
			!followed.has(match.homeTeamId ?? "") &&
			!followed.has(match.awayTeamId ?? "")
		)
			continue;
		const day = match.startTime
			? dateInZone(new Date(match.startTime), zone)
			: match.date;
		const bucket = dayMatches.get(day) ?? [];
		bucket.push(match);
		dayMatches.set(day, bucket);
	}
	for (const matches of dayMatches.values()) {
		matches.sort(
			(a, b) =>
				(a.startTime ?? "~").localeCompare(b.startTime ?? "~") ||
				a.id.localeCompare(b.id),
		);
	}
	const visibleEvents =
		view === "all"
			? (snapshot?.events ?? []).filter((event) =>
					passesFilters(event.competitionId),
				)
			: [];
	const eventsOn = (day: string) =>
		visibleEvents.filter(
			(event) => event.startDate <= day && event.endDate >= day,
		);
	return { teams, competitions, dayMatches, eventsOn, fullTime };
}

type CalendarEntries = ReturnType<typeof calendarEntries>;

function CalendarHeaderBar({
	month,
	view,
	setView,
	teamPicker,
	filters,
	setFilters,
	competitions,
	changeMonth,
	goToday,
}: {
	month: string;
	view: View;
	setView: (view: View) => void;
	teamPicker: React.ReactNode;
	filters: Filters;
	setFilters: (filters: Filters) => void;
	competitions: Competition[];
	changeMonth: (delta: number) => void;
	goToday: () => void;
}) {
	const { region, competitionId, type } = filters;
	const regions = [...new Set(competitions.map((item) => item.region))].sort();
	const hasFilters = Boolean(region || competitionId || type);

	return (
		<div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
			<h1
				id="calendar-month"
				className="text-foreground flex items-baseline gap-2.5 text-2xl font-normal tracking-tight sm:text-3xl"
				aria-live="polite"
			>
				<span className="sr-only">{monthLabel(month)}</span>
				<span aria-hidden="true">{monthName(month)}</span>
				<span
					className="font-areal-mono text-muted-foreground text-base sm:text-lg"
					aria-hidden="true"
				>
					{month.slice(0, 4)}
				</span>
			</h1>

			<div className="flex flex-wrap items-center gap-2">
				<fieldset className="border-border bg-muted/60 inline-flex h-9 items-stretch border">
					<legend className="sr-only">Partidos a mostrar</legend>
					<button
						type="button"
						aria-pressed={view === "all"}
						onClick={() => setView("all")}
						className={cn(
							"inline-flex items-center px-3 text-sm transition-colors",
							view === "all"
								? "bg-background text-foreground font-medium"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						Todos
					</button>
					<button
						type="button"
						aria-pressed={view === "favorites"}
						onClick={() => setView("favorites")}
						className={cn(
							"border-border inline-flex items-center gap-1.5 border-l px-3 text-sm transition-colors",
							view === "favorites"
								? "bg-background text-foreground font-medium"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						<StarIcon className="size-3.5" aria-hidden="true" />
						<span>Mis equipos</span>
					</button>
				</fieldset>

				<Popover>
					<PopoverTrigger render={<Button variant="outline" />}>
						<FunnelIcon data-icon="inline-start" />
						<span>Filtros</span>
						{hasFilters && (
							<span
								className="bg-foreground size-1.5 rounded-full"
								aria-hidden="true"
							/>
						)}
					</PopoverTrigger>
					<PopoverContent align="end">
						<PopoverTitle>Filtros del calendario</PopoverTitle>
						<FilterSelect
							label="Región"
							value={region}
							onChange={(region) => setFilters({ ...filters, region })}
							options={[
								{ value: "", label: "Todas las regiones" },
								...regions.map((entry) => ({ value: entry, label: entry })),
							]}
						/>
						<FilterSelect
							label="Competición"
							value={competitionId}
							onChange={(competitionId) =>
								setFilters({ ...filters, competitionId })
							}
							options={[
								{ value: "", label: "Todas las competiciones" },
								...competitions.map((entry) => ({
									value: entry.id,
									label: entry.name,
								})),
							]}
						/>
						<FilterSelect
							label="Tipo"
							value={type}
							onChange={(type) => setFilters({ ...filters, type })}
							options={[
								{ value: "", label: "Todos los tipos" },
								...Object.entries(competitionTypes).map(([value, label]) => ({
									value,
									label,
								})),
							]}
						/>
						{hasFilters && (
							<Button
								variant="ghost"
								size="sm"
								className="text-muted-foreground hover:text-foreground justify-start px-0 hover:bg-transparent"
								onClick={() => setFilters(emptyFilters)}
							>
								Limpiar filtros
							</Button>
						)}
					</PopoverContent>
				</Popover>

				{teamPicker}

				<nav aria-label="Navegación por mes" className="ml-auto sm:ml-0">
					<div className="divide-border border-border inline-flex h-9 items-center divide-x border">
						<Button
							variant="ghost"
							size="icon"
							className="h-full w-9 border-0"
							aria-label="Mes anterior"
							onClick={() => changeMonth(-1)}
						>
							<CaretLeftIcon />
						</Button>
						<Button
							variant="ghost"
							className="h-full border-0 px-3 text-sm"
							onClick={goToday}
						>
							Hoy
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className="h-full w-9 border-0"
							aria-label="Mes siguiente"
							onClick={() => changeMonth(1)}
						>
							<CaretRightIcon />
						</Button>
					</div>
				</nav>
			</div>
		</div>
	);
}

function CalendarGrid({
	month,
	today,
	activeDay,
	days,
	zones,
	zone,
	setZone,
	chooseDay,
	entries,
	loading,
	snapshot,
}: {
	month: string;
	today: string;
	activeDay: string;
	days: string[];
	zones: string[];
	zone: string;
	setZone: (zone: string) => void;
	chooseDay: (day: string) => void;
	entries: CalendarEntries;
	loading: boolean;
	snapshot?: Snapshot;
}) {
	const { teams, competitions, dayMatches, eventsOn, fullTime } = entries;

	return (
		<section
			className="min-w-0"
			aria-labelledby="calendar-month"
			aria-busy={loading}
		>
			<div className="border-border bg-background border">
				<div
					className="border-border bg-border grid grid-cols-7 gap-px border-b"
					aria-hidden="true"
				>
					{weekdays.map(([short, long]) => (
						<div
							key={long}
							className="font-areal-mono bg-background text-muted-foreground px-2 py-2.5 text-center text-[11px] font-medium sm:px-3 sm:text-left"
						>
							{short}
						</div>
					))}
				</div>

				<div className="bg-border grid grid-cols-7 gap-px">
					{days.map((day) => {
						const matches = dayMatches.get(day) ?? [];
						const events = eventsOn(day);
						const count = matches.length + events.length;
						const types = new Set(
							[...matches, ...events].map(
								({ competitionId }) => competitions.get(competitionId)?.type,
							),
						);
						const markerType =
							types.size === 1 ? types.values().next().value : undefined;
						const isOutside = !day.startsWith(month);
						const isToday = day === today;
						const isSelected = day === activeDay;

						return (
							<div
								key={day}
								data-outside={isOutside}
								data-selected={isSelected}
								className={cn(
									"group/day bg-background has-[>button:focus-visible]:outline-ring relative flex min-h-14 min-w-0 flex-col gap-1.5 p-1 transition-colors has-[>button:focus-visible]:z-10 has-[>button:focus-visible]:outline-2 has-[>button:focus-visible]:-outline-offset-2 sm:min-h-24 sm:p-2 lg:min-h-28",
									isOutside
										? "rift-hatch text-muted-foreground/70 hover:bg-card"
										: isToday
											? "bg-muted hover:bg-accent"
											: "hover:bg-card",
									isSelected && "ring-foreground z-10 ring-1 ring-inset",
								)}
							>
								<button
									type="button"
									aria-current={isToday ? "date" : undefined}
									aria-pressed={isSelected}
									aria-label={`${dayLabel(day)}, ${matches.length} ${matches.length === 1 ? "partido" : "partidos"}${events.length ? `, ${events.length} ${events.length === 1 ? "evento" : "eventos"}` : ""}`}
									onClick={() => chooseDay(day)}
									className={cn(
										"font-areal-mono flex h-full min-h-11 w-full flex-col items-center justify-start pt-1.5 text-xs transition-colors outline-none after:absolute after:inset-0 after:z-0 focus-visible:outline-none sm:size-7 sm:min-h-0 sm:justify-center sm:pt-0",
										isToday
											? "bg-foreground text-background font-medium"
											: isOutside
												? "text-muted-foreground/70 group-hover/day:text-foreground"
												: isSelected
													? "text-foreground font-medium"
													: "text-foreground",
									)}
								>
									<span>{Number(day.slice(-2))}</span>
									{count > 0 && (
										<span
											className="mt-1 inline-flex items-center gap-1 sm:hidden"
											aria-hidden="true"
										>
											<CompetitionDot type={markerType} neutral={isToday} />
											<span className="text-[10px] leading-none opacity-80">
												{count > 9 ? "9+" : count}
											</span>
										</span>
									)}
								</button>

								<div className="pointer-events-none relative z-10 hidden min-w-0 flex-col gap-1 sm:flex">
									{matches.slice(0, 2).map((match) => {
										const home = teams.get(match.homeTeamId ?? "");
										const away = teams.get(match.awayTeamId ?? "");
										const competition = competitions.get(match.competitionId);
										const isCancelled = match.status === "cancelled";
										return (
											<MatchDetails
												key={match.id}
												match={match}
												home={home}
												away={away}
												competition={competition}
												time={fullTime(match)}
												trigger={
													<button
														type="button"
														data-status={match.status}
														aria-label={`${home?.name ?? "Por confirmar"} vs. ${away?.name ?? "Por confirmar"}, ${fullTime(match)}, ${statusLabels[match.status]}`}
														className={cn(
															"pointer-events-auto flex min-h-6 w-full min-w-0 items-center gap-1.5 px-1.5 py-1 text-left text-xs transition-colors focus-visible:-outline-offset-2",
															isToday
																? "bg-background hover:bg-accent"
																: "bg-muted/75 hover:bg-accent",
															isCancelled &&
																"text-muted-foreground line-through opacity-65",
															match.status === "postponed" &&
																"border-border border border-dashed",
														)}
													>
														<CompetitionDot
															type={competition?.type}
															neutral={isCancelled}
														/>
														<span className="font-areal-mono text-muted-foreground hidden shrink-0 text-[11px] xl:inline">
															{match.startTime ? fullTime(match) : "—"}
														</span>
														<span
															className={cn(
																"truncate font-medium",
																isCancelled
																	? "text-muted-foreground"
																	: "text-foreground",
															)}
														>
															{home?.code ?? "?"} – {away?.code ?? "?"}
														</span>
													</button>
												}
											/>
										);
									})}
									{events
										.slice(0, Math.max(0, 2 - matches.length))
										.map((event) => (
											<EventDetails
												key={event.id}
												event={event}
												trigger={
													<button
														type="button"
														className={cn(
															"pointer-events-auto flex min-h-6 w-full min-w-0 items-center gap-1.5 px-1.5 py-1 text-left text-xs transition-colors focus-visible:-outline-offset-2",
															isToday
																? "bg-background hover:bg-accent"
																: "bg-muted/75 hover:bg-accent",
														)}
													>
														<CompetitionDot
															type={competitions.get(event.competitionId)?.type}
														/>
														<span className="text-foreground truncate font-medium">
															{event.name}
														</span>
													</button>
												}
											/>
										))}
									{count > 2 && (
										<button
											type="button"
											className="font-areal-mono text-muted-foreground hover:text-foreground pointer-events-auto self-start px-1.5 py-0.5 text-[11px] transition-colors focus-visible:-outline-offset-2"
											aria-label={`Ver la agenda del ${dayLabel(day)}`}
											onClick={() => chooseDay(day)}
										>
											+{count - 2} más
										</button>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>

			<footer className="text-muted-foreground mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
				<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
					<span className="inline-flex items-center gap-1.5">
						<GlobeIcon className="size-3.5" aria-hidden="true" />
						<span className="sr-only" id="zone-label">
							Zona horaria
						</span>
						<Select
							value={zone}
							onValueChange={(next) => next && setZone(next)}
						>
							<SelectTrigger
								size="sm"
								className="text-muted-foreground hover:border-border hover:text-foreground h-7 max-w-48 border-transparent px-1.5 text-xs"
								aria-labelledby="zone-label"
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									{zones.map((entry) => (
										<SelectItem key={entry} value={entry}>
											{entry.replaceAll("_", " ")}
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>
					</span>

					<div className="flex flex-wrap items-center gap-3">
						{Object.entries(competitionTypes).map(([key, label]) => (
							<span key={key} className="inline-flex items-center gap-1.5">
								<CompetitionDot type={key} />
								<span>{label}</span>
							</span>
						))}
					</div>
				</div>

				<div className="flex items-center gap-3">
					{snapshot?.source === "demo" && <span>Datos de demostración</span>}
					{snapshot && <CoverageDialog snapshot={snapshot} />}
				</div>
			</footer>
		</section>
	);
}

function CalendarAgenda({
	day,
	entries,
	loading,
	emptyMessage,
	filteredEmpty,
	clearFilters,
}: {
	day: string;
	entries: CalendarEntries;
	loading: boolean;
	emptyMessage: string;
	filteredEmpty: boolean;
	clearFilters: () => void;
}) {
	const { teams, competitions, dayMatches, eventsOn, fullTime } = entries;
	const activeMatches = dayMatches.get(day) ?? [];
	const activeEvents = eventsOn(day);

	return (
		<aside
			id="rift-agenda"
			className="border-border bg-background min-w-0 scroll-mt-20 border lg:sticky lg:top-20"
			aria-labelledby="agenda-day"
		>
			<header className="border-border border-b px-5 py-4">
				<p className="text-muted-foreground text-xs">Agenda del día</p>
				<h2
					id="agenda-day"
					className="mt-2 flex items-end gap-3"
					aria-live="polite"
				>
					<span className="sr-only">{dayLabel(day)}</span>
					<span
						className="font-areal-mono text-foreground text-4xl leading-none font-normal tracking-tight"
						aria-hidden="true"
					>
						{day.slice(-2)}
					</span>
					<span
						className="text-muted-foreground pb-0.5 text-sm first-letter:uppercase"
						aria-hidden="true"
					>
						{dayCaption(day)}
					</span>
				</h2>
			</header>

			{loading && (
				<div className="grid gap-3 p-5">
					<Skeleton className="h-16 w-full" />
					<Skeleton className="h-16 w-full" />
				</div>
			)}

			{!loading && activeMatches.length === 0 && activeEvents.length === 0 && (
				<div className="text-muted-foreground grid gap-2 px-5 py-6 text-sm">
					<p>{emptyMessage}</p>
					{filteredEmpty && (
						<Button
							variant="link"
							className="h-auto justify-start p-0 text-sm"
							onClick={clearFilters}
						>
							Quitar filtros
						</Button>
					)}
				</div>
			)}

			{(activeMatches.length > 0 || activeEvents.length > 0) && (
				<div className="divide-border divide-y">
					{activeMatches.map((match) => {
						const home = teams.get(match.homeTeamId ?? "");
						const away = teams.get(match.awayTeamId ?? "");
						const competition = competitions.get(match.competitionId);
						const isCancelled = match.status === "cancelled";
						return (
							<MatchDetails
								key={match.id}
								match={match}
								home={home}
								away={away}
								competition={competition}
								time={fullTime(match)}
								trigger={
									<button
										type="button"
										className={cn(
											"hover:bg-muted/50 flex w-full flex-col items-start gap-2.5 px-5 py-4 text-left transition-colors focus-visible:-outline-offset-2",
											isCancelled && "opacity-65",
										)}
									>
										<span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
											<CompetitionDot
												type={competition?.type}
												neutral={isCancelled}
											/>
											<span className="font-areal-mono text-foreground font-medium">
												{fullTime(match)}
											</span>
											<span>{competition?.name}</span>
											{(isCancelled || match.status === "postponed") && (
												<span>· {statusLabels[match.status]}</span>
											)}
										</span>
										<span
											className={cn(
												"grid w-full gap-1.5",
												isCancelled && "line-through",
											)}
										>
											<span className="flex items-center gap-2.5 text-sm">
												<TeamCode code={home?.code ?? "?"} />
												<span className="text-foreground line-clamp-2 font-medium">
													{home?.name ?? "Por confirmar"}
												</span>
											</span>
											<span className="flex items-center gap-2.5 text-sm">
												<TeamCode code={away?.code ?? "?"} />
												<span className="text-foreground line-clamp-2 font-medium">
													{away?.name ?? "Por confirmar"}
												</span>
											</span>
										</span>
									</button>
								}
							/>
						);
					})}

					{activeEvents.map((event) => (
						<EventDetails
							key={event.id}
							event={event}
							trigger={
								<button
									type="button"
									className="hover:bg-muted/50 flex w-full flex-col items-start gap-1.5 px-5 py-4 text-left transition-colors focus-visible:-outline-offset-2"
								>
									<span className="text-muted-foreground flex items-center gap-2 text-xs">
										<CompetitionDot
											type={competitions.get(event.competitionId)?.type}
										/>
										<span>
											Evento · {competitions.get(event.competitionId)?.name}
										</span>
									</span>
									<span className="text-foreground text-sm font-medium">
										{event.name}
									</span>
								</button>
							}
						/>
					))}
				</div>
			)}
		</aside>
	);
}

export default function Calendar({ initialDay }: { initialDay: string }) {
	const [view, setView] = useState<View>("all");
	const [selection, setSelection] = useState<{ month: string; day?: string }>();
	const [filters, setFilters] = useState<Filters>(emptyFilters);
	const filteredEmpty = Boolean(
		filters.region || filters.competitionId || filters.type,
	);
	const [chosenZone, setZone] = useState("");
	const localToday = useSyncExternalStore(
		noSubscription,
		findToday,
		() => initialDay,
	);
	const localZone = useSyncExternalStore(
		noSubscription,
		deviceZone,
		() => "UTC",
	);
	const zone = chosenZone || localZone;
	const today = chosenZone ? dateInZone(new Date(), zone) : localToday;
	const month = selection?.month ?? today.slice(0, 7);
	const days = calendarDays(month);
	const from = offsetDay(days[0] ?? today, -1);
	const to = offsetDay(days.at(-1) ?? today, 1);
	const trpc = useTRPC();
	const timeline = useQuery(
		trpc.calendar.snapshot.queryOptions({ from, to }, { staleTime: 60_000 }),
	);
	const snapshot = timeline.data;
	const favorites = useFavorites(
		snapshot ? new Set(snapshot.teams.map((team) => team.id)) : undefined,
	);
	const entries = calendarEntries(snapshot, filters, view, favorites.ids, zone);
	const activeDay =
		selection?.day ?? (today.startsWith(month) ? today : `${month}-01`);
	const emptyMessage = timeline.isError
		? "Calendario no disponible."
		: view === "favorites" && !favorites.ids.length
			? "Añade equipos favoritos para ver sus partidos."
			: filteredEmpty
				? "Los filtros ocultan los partidos de este día."
				: "No hay partidos para este día.";
	const chooseDay = (day: string) => {
		setSelection({ month: day.slice(0, 7), day });
		if (window.matchMedia("(max-width: 39.999rem)").matches)
			requestAnimationFrame(() =>
				document
					.querySelector("#rift-agenda")
					?.scrollIntoView({ behavior: "smooth", block: "start" }),
			);
	};
	const changeMonth = (delta: number) =>
		setSelection({ month: moveMonth(month, delta) });
	const zones = [
		...new Set([
			localZone,
			"Europe/Madrid",
			"UTC",
			"America/Los_Angeles",
			"America/Sao_Paulo",
			"Asia/Seoul",
			"Asia/Shanghai",
			"Asia/Singapore",
		]),
	];

	return (
		<main className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10">
			<CalendarHeaderBar
				month={month}
				view={view}
				setView={setView}
				teamPicker={
					<TeamPicker teams={snapshot?.teams ?? []} favorites={favorites} />
				}
				filters={filters}
				setFilters={setFilters}
				competitions={snapshot?.competitions ?? []}
				changeMonth={changeMonth}
				goToday={() => setSelection(undefined)}
			/>

			{timeline.isError && (
				<div
					className="border-border bg-muted/40 text-muted-foreground mb-4 flex items-center justify-between gap-4 border px-4 py-3 text-sm"
					role="status"
				>
					<span>No se pudo cargar el calendario.</span>
					<Button
						variant="link"
						className="h-auto p-0 text-sm"
						onClick={() => timeline.refetch()}
					>
						Reintentar
					</Button>
				</div>
			)}

			<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<CalendarGrid
					month={month}
					today={today}
					activeDay={activeDay}
					days={days}
					zones={zones}
					zone={zone}
					setZone={setZone}
					chooseDay={chooseDay}
					entries={entries}
					loading={timeline.isPending}
					snapshot={snapshot}
				/>
				<CalendarAgenda
					day={activeDay}
					entries={entries}
					loading={timeline.isPending}
					emptyMessage={emptyMessage}
					filteredEmpty={filteredEmpty}
					clearFilters={() => setFilters(emptyFilters)}
				/>
			</div>
		</main>
	);
}
