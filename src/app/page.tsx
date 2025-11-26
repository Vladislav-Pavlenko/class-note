"use client";
import { useEffect, useState } from "react";
import styles from "./page.module.css";

type WeekDay =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY";

interface Subject {
  id?: number;
  name: string;
  homework: string;
  order: number;
}
interface Day {
  id?: number;
  date: string;
  dayOfWeek: WeekDay;
  subjects: Subject[];
  weekId?: number;
}

const weekDayNames: Record<WeekDay, string> = {
  MONDAY: "Понеділок",
  TUESDAY: "Вівторок",
  WEDNESDAY: "Середа",
  THURSDAY: "Четвер",
  FRIDAY: "П’ятниця",
  SATURDAY: "Субота",
};

export default function DiaryPage() {
  const [days, setDays] = useState<Day[]>([]);
  const [weekId, setWeekId] = useState<number | null>(null);

  // ★★★ NOVO: СТЕЙТИ ПОЛІВ ПОШУКУ ★★★
  const [query, setQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterDate, setFilterDate] = useState("");

  const today = new Date().toISOString().split("T")[0];

  // Debounce пошуку
  useEffect(() => {
    const timeout = setTimeout(() => {
      loadWeek(weekId);
    }, 300);
    return () => clearTimeout(timeout);
  }, [query, filterSubject, filterDate]);

  useEffect(() => {
    loadWeek();
  }, []);

  const loadWeek = async (week?: number | null) => {
    const params = new URLSearchParams();

    if (week) params.set("weekId", String(week));
    if (query) params.set("q", query);
    if (filterSubject) params.set("subject", filterSubject);
    if (filterDate) params.set("date", filterDate);

    const url = `/api/days?${params.toString()}`;
    const res = await fetch(url);
    const data = await res.json();

    setDays(data.data || []);
    if (data.data?.length) setWeekId(data.data[0].weekId);
  };

  const updateDay = async (day: Day) => {
    if (!day.id) return;
    await fetch(`/api/days?id=${day.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(day),
    });

    setDays((prev) =>
      prev.map((d) => (d.id === day.id ? { ...d, ...day } : d)),
    );
  };

  const deleteDay = async (dayId?: number) => {
    if (!dayId) return;
    const res = await fetch(`/api/days?id=${dayId}`, { method: "DELETE" });
    const data = await res.json();
    if (data.deletedId)
      setDays((prev) => prev.filter((d) => d.id !== data.deletedId));
  };

  const handleChangeSubject = (
    dayIndex: number,
    subjIndex: number,
    field: "name" | "homework",
    value: string,
  ) => {
    const newDays = [...days];
    newDays[dayIndex].subjects[subjIndex][field] = value;
    setDays(newDays);
  };

  const createNewWeek = async () => {
    const weekdays: WeekDay[] = [
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
    ];
    const startDate = new Date();

    const daysData = weekdays.map((d, i) => {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);

      return {
        date: date.toISOString().split("T")[0],
        dayOfWeek: d,
        subjects: Array.from({ length: 8 }, (_, j) => ({
          name: "",
          homework: "",
          order: j + 1,
        })),
      };
    });

    const res = await fetch("/api/days", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days: daysData }),
    });
    const data = await res.json();

    setWeekId(data.weekId);
    loadWeek(data.weekId);
  };

  // ★★★ УНІКАЛЬНИЙ СПИСОК ПРЕДМЕТІВ ДЛЯ ФІЛЬТРА ★★★
  const allSubjects = Array.from(
    new Set(days.flatMap((d) => d.subjects.map((s) => s.name)).filter(Boolean)),
  );

  return (
    <main className={styles.container}>
      {/* ★★★★★ ФІЛЬТРИ ТА ПОШУК ★★★★★ */}
      <section className={styles.filterBar}>
        <input
          className={styles.input}
          placeholder="Пошук..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <select
          className={styles.input}
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
        >
          <option value="">Всі предмети</option>
          {allSubjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <input
          type="date"
          className={styles.input}
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
        />
      </section>

      {/* КНОПКИ ТИЖНІВ */}
      <nav className={styles.buttons}>
        <button
          onClick={() => loadWeek((weekId || 1) - 1)}
          className={styles.button}
        >
          Попередній тиждень
        </button>
        <button
          onClick={() => loadWeek((weekId || 1) + 1)}
          className={styles.button}
        >
          Наступний тиждень
        </button>
        <button onClick={createNewWeek} className={styles.buttonPrimary}>
          Новий тиждень
        </button>
      </nav>

      {/* ДНІ ТИЖНЯ */}
      {days.map((day, i) => (
        <section
          key={day.id || i}
          className={`${styles.dayForm} ${
            day.date === today ? styles.today : ""
          }`}
        >
          <header className={styles.dayHeader}>
            <h2>
              {weekDayNames[day.dayOfWeek]} –{" "}
              {day.date ? new Date(day.date).toLocaleDateString("uk-UA") : ""}
            </h2>

            <div>
              <button
                onClick={() => updateDay(day)}
                className={styles.submitButton}
              >
                Оновити
              </button>
              <button
                onClick={() => deleteDay(day.id)}
                className={styles.buttonDanger}
              >
                Видалити
              </button>
            </div>
          </header>

          <div className={styles.subjectGrid}>
            {day.subjects.map((s, j) => (
              <div key={j} className={styles.subjectInput}>
                <input
                  className={styles.input}
                  placeholder="Предмет"
                  value={s.name}
                  onChange={(e) =>
                    handleChangeSubject(i, j, "name", e.target.value)
                  }
                />
                <input
                  className={styles.input}
                  placeholder="Домашнє завдання"
                  value={s.homework}
                  onChange={(e) =>
                    handleChangeSubject(i, j, "homework", e.target.value)
                  }
                />
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
