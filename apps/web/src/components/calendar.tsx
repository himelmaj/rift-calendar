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
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@clr/ui/components/select";
import { Skeleton } from "@clr/ui/components/skeleton";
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
			<DialogTrigger
				render={<Button className="rift-control" variant="outline" />}
			>
				<StarIcon data-icon="inline-start" />{" "}
				<span>Editar equipos seguidos</span>
				{favorites.ids.length > 0 && (
					<span className="rift-count">{favorites.ids.length}</span>
				)}
			</DialogTrigger>
			<DialogContent className="rift-dialog">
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
				<div className="rift-team-list">
					{filtered.map((team) => (
						<label
							className="rift-team-row"
							key={team.id}
							htmlFor={`favorite-${team.id}`}
						>
							<span className="rift-team-avatar">{team.code.slice(0, 4)}</span>
							<span className="min-w-0 flex-1">
								<span className="block truncate font-medium">{team.name}</span>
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
						<p className="text-muted-foreground py-4 text-sm">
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
			<DialogContent className="rift-dialog">
				<DialogHeader>
					<DialogTitle>
						{home?.name ?? "Por confirmar"} vs. {away?.name ?? "Por confirmar"}
					</DialogTitle>
					<DialogDescription>
						{competition?.name ?? "Competición"} · {time}
					</DialogDescription>
				</DialogHeader>
				<p className="text-sm">
					{statusLabels[match.status]}
					{match.format ? ` · ${match.format}` : ""}
				</p>
				<div className="flex flex-wrap gap-3 text-sm">
					{match.streamUrl && (
						<a
							className="rift-link"
							href={match.streamUrl}
							target="_blank"
							rel="noreferrer"
						>
							Ver retransmisión
						</a>
					)}
					{match.sourceUrl && (
						<a
							className="rift-link"
							href={match.sourceUrl}
							target="_blank"
							rel="noreferrer"
						>
							Fuente del partido
						</a>
					)}
				</div>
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
			<DialogContent className="rift-dialog">
				<DialogHeader>
					<DialogTitle>{event.name}</DialogTitle>
					<DialogDescription>
						{dayLabel(event.startDate)}
						{event.startDate !== event.endDate &&
							` al ${dayLabel(event.endDate)}`}
					</DialogDescription>
				</DialogHeader>
				<p className="text-sm">Programación de partidos por confirmar.</p>
				{event.sourceUrl && (
					<a
						className="rift-link text-sm"
						href={event.sourceUrl}
						target="_blank"
						rel="noreferrer"
					>
						Fuente del evento
					</a>
				)}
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
		<div className="rift-filter-label">
			<span>{label}</span>
			<Select
				items={options}
				value={value}
				onValueChange={(next) => onChange(next ?? "")}
			>
				<SelectTrigger className="rift-select">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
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

function CalendarToolbar({
	view,
	setView,
	teamPicker,
	filters,
	setFilters,
	competitions,
}: {
	view: View;
	setView: (view: View) => void;
	teamPicker: React.ReactNode;
	filters: Filters;
	setFilters: (filters: Filters) => void;
	competitions: Competition[];
}) {
	const { region, competitionId, type } = filters;
	const regions = [...new Set(competitions.map((item) => item.region))].sort();
	const hasFilters = Boolean(region || competitionId || type);
	return (
		<div className="rift-toolbar">
			<fieldset className="rift-segment">
				<legend className="sr-only">Partidos a mostrar</legend>
				<Button
					className="rift-segment-button"
					variant="ghost"
					aria-pressed={view === "all"}
					onClick={() => setView("all")}
				>
					Todos
				</Button>
				<Button
					className="rift-segment-button"
					variant="ghost"
					aria-pressed={view === "favorites"}
					onClick={() => setView("favorites")}
				>
					<StarIcon data-icon="inline-start" /> Mis equipos
				</Button>
			</fieldset>
			<div className="rift-toolbar-actions">
				<Popover>
					<PopoverTrigger
						render={<Button className="rift-control" variant="outline" />}
					>
						<FunnelIcon data-icon="inline-start" /> Filtros
						{hasFilters && (
							<span className="rift-filter-dot" aria-hidden="true" />
						)}
					</PopoverTrigger>
					<PopoverContent align="end" className="rift-filter-panel">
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
							<Button variant="ghost" onClick={() => setFilters(emptyFilters)}>
								Limpiar filtros
							</Button>
						)}
					</PopoverContent>
				</Popover>
				{teamPicker}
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
}) {
	const { teams, competitions, dayMatches, eventsOn, fullTime } = entries;
	return (
		<section
			className="rift-calendar"
			aria-labelledby="calendar-month"
			aria-busy={loading}
		>
			<div className="rift-weekdays" aria-hidden="true">
				{weekdays.map(([short, long]) => (
					<span key={long}>{short}</span>
				))}
			</div>
			<div className="rift-month-grid">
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
					return (
						<div
							key={day}
							className="rift-day"
							data-outside={!day.startsWith(month)}
							data-selected={day === activeDay}
						>
							<Button
								variant="ghost"
								className="rift-date"
								aria-current={day === today ? "date" : undefined}
								aria-pressed={day === activeDay}
								aria-label={`${dayLabel(day)}, ${matches.length} ${matches.length === 1 ? "partido" : "partidos"}${events.length ? `, ${events.length} ${events.length === 1 ? "evento" : "eventos"}` : ""}`}
								onClick={() => chooseDay(day)}
							>
								{Number(day.slice(-2))}
								{count > 0 && (
									<span
										className="rift-mobile-marker"
										data-type={markerType}
										aria-hidden="true"
									>
										{count > 9 ? "9+" : count}
									</span>
								)}
							</Button>
							<div className="rift-cell-matches">
								{matches.slice(0, 2).map((match) => {
									const home = teams.get(match.homeTeamId ?? "");
									const away = teams.get(match.awayTeamId ?? "");
									const competition = competitions.get(match.competitionId);
									return (
										<MatchDetails
											key={match.id}
											match={match}
											home={home}
											away={away}
											competition={competition}
											time={fullTime(match)}
											trigger={
												<Button
													variant="ghost"
													className="rift-match"
													data-type={competition?.type}
													data-status={match.status}
													aria-label={`${home?.name ?? "Por confirmar"} vs. ${away?.name ?? "Por confirmar"}, ${fullTime(match)}, ${statusLabels[match.status]}`}
												>
													<span className="rift-match-time">
														{match.startTime ? fullTime(match) : "—"}
													</span>
													<span className="truncate">
														{home?.code ?? "?"} – {away?.code ?? "?"}
													</span>
												</Button>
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
												<Button
													variant="ghost"
													className="rift-match"
													data-type={
														competitions.get(event.competitionId)?.type
													}
												>
													<span className="truncate">{event.name}</span>
												</Button>
											}
										/>
									))}
								{count > 2 && (
									<Button
										variant="ghost"
										className="rift-more"
										aria-label={`Ver la agenda del ${dayLabel(day)}`}
										onClick={() => chooseDay(day)}
									>
										+{count - 2} más
									</Button>
								)}
							</div>
						</div>
					);
				})}
			</div>
			<div className="rift-calendar-note">
				<span className="rift-zone">
					<GlobeIcon size={15} aria-hidden="true" />
					<span className="sr-only" id="zone-label">
						Zona horaria
					</span>
					<Select value={zone} onValueChange={(next) => next && setZone(next)}>
						<SelectTrigger
							className="rift-zone-select"
							aria-labelledby="zone-label"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{zones.map((entry) => (
								<SelectItem key={entry} value={entry}>
									{entry.replaceAll("_", " ")}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</span>
				<div className="rift-legend">
					{Object.entries(competitionTypes).map(([key, label]) => (
						<span key={key} data-type={key}>
							<i aria-hidden="true" />
							{label}
						</span>
					))}
				</div>
			</div>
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
		<aside className="rift-agenda" aria-labelledby="agenda-day">
			<header className="rift-agenda-heading">
				<p>Agenda del día</p>
				<h2 id="agenda-day" aria-live="polite">
					<span className="sr-only">{dayLabel(day)}</span>
					<span className="rift-agenda-date" aria-hidden="true">
						{day.slice(-2)}
					</span>
					<span className="rift-agenda-caption" aria-hidden="true">
						{dayCaption(day)}
					</span>
				</h2>
			</header>
			{loading && (
				<div className="grid gap-3 p-4">
					<Skeleton className="h-16 rounded-lg" />
					<Skeleton className="h-16 rounded-lg" />
				</div>
			)}
			{!loading && activeMatches.length === 0 && activeEvents.length === 0 && (
				<div className="rift-agenda-empty">
					<p>{emptyMessage}</p>
					{filteredEmpty && (
						<Button variant="link" onClick={clearFilters}>
							Quitar filtros
						</Button>
					)}
				</div>
			)}
			{activeMatches.map((match) => {
				const home = teams.get(match.homeTeamId ?? "");
				const away = teams.get(match.awayTeamId ?? "");
				const competition = competitions.get(match.competitionId);
				return (
					<MatchDetails
						key={match.id}
						match={match}
						home={home}
						away={away}
						competition={competition}
						time={fullTime(match)}
						trigger={
							<Button variant="ghost" className="rift-agenda-match">
								<span className="rift-agenda-meta">
									<span className="rift-agenda-time">{fullTime(match)}</span>
									<span>{competition?.name}</span>
									{(match.status === "cancelled" ||
										match.status === "postponed") && (
										<span>· {statusLabels[match.status]}</span>
									)}
								</span>
								<span className="rift-agenda-pair">
									<span className="rift-team-avatar">{home?.code ?? "?"}</span>
									<span className="line-clamp-2 font-semibold wrap-anywhere whitespace-normal">
										{home?.name ?? "Por confirmar"}
									</span>
								</span>
								<span className="rift-agenda-pair">
									<span className="rift-team-avatar">{away?.code ?? "?"}</span>
									<span className="line-clamp-2 font-semibold wrap-anywhere whitespace-normal">
										{away?.name ?? "Por confirmar"}
									</span>
								</span>
							</Button>
						}
					/>
				);
			})}
			{activeEvents.map((event) => (
				<EventDetails
					key={event.id}
					event={event}
					trigger={
						<Button variant="ghost" className="rift-agenda-match">
							<span className="rift-agenda-meta">
								Evento · {competitions.get(event.competitionId)?.name}
							</span>
							<span className="rift-agenda-pair">
								<span className="truncate">{event.name}</span>
							</span>
						</Button>
					}
				/>
			))}
		</aside>
	);
}

function Coverage({ snapshot }: { snapshot?: Snapshot }) {
	return (
		<footer className="rift-footer">
			{snapshot?.source === "demo" && <span>Datos de demostración</span>}
			{snapshot && (
				<Dialog>
					<DialogTrigger render={<Button variant="link" />}>
						Cobertura
					</DialogTrigger>
					<DialogContent className="rift-dialog">
						<DialogHeader>
							<DialogTitle>Cobertura</DialogTitle>
							<DialogDescription>
								{snapshot.source === "demo"
									? "Competiciones incluidas en la demostración."
									: "Competiciones incluidas en el calendario."}
							</DialogDescription>
						</DialogHeader>
						<ul className="rift-team-list">
							{snapshot.competitions.map((entry) => (
								<li className="rift-coverage-row" key={entry.id}>
									<span>{entry.name}</span>
									<span>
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
			)}
		</footer>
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
		if (window.matchMedia("(max-width: 42rem)").matches)
			requestAnimationFrame(() =>
				document
					.querySelector(".rift-agenda")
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
		<main className="rift-container rift-main">
			<div className="rift-intro">
				<h1 id="calendar-month" className="rift-month-title" aria-live="polite">
					<span className="sr-only">{monthLabel(month)}</span>
					<span className="rift-month-name" aria-hidden="true">
						{monthName(month)}
					</span>
					<span className="rift-month-year" aria-hidden="true">
						{month.slice(0, 4)}
					</span>
				</h1>
				<nav className="rift-month-navigation" aria-label="Navegación por mes">
					<div className="rift-month-buttons">
						<Button
							variant="ghost"
							size="icon"
							className="rift-control"
							aria-label="Mes anterior"
							onClick={() => changeMonth(-1)}
						>
							<CaretLeftIcon />
						</Button>
						<Button
							variant="outline"
							className="rift-control"
							onClick={() => setSelection(undefined)}
						>
							Hoy
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className="rift-control"
							aria-label="Mes siguiente"
							onClick={() => changeMonth(1)}
						>
							<CaretRightIcon />
						</Button>
					</div>
				</nav>
			</div>

			<CalendarToolbar
				view={view}
				setView={setView}
				teamPicker={
					<TeamPicker teams={snapshot?.teams ?? []} favorites={favorites} />
				}
				filters={filters}
				setFilters={setFilters}
				competitions={snapshot?.competitions ?? []}
			/>

			{timeline.isError && (
				<p className="rift-error" role="status">
					No se pudo cargar el calendario.{" "}
					<Button variant="link" onClick={() => timeline.refetch()}>
						Reintentar
					</Button>
				</p>
			)}

			<div className="rift-workspace">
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

			<Coverage snapshot={snapshot} />
		</main>
	);
}
