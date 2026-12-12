import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import App from "@/app/App";
import { searchRecipesAdvanced } from "@/features/recipes/api/recipeApi";
import {
  addSearchHistory,
  clearSearchHistory,
  loadSearchHistory,
  removeSearchHistory,
} from "@/features/search/utils/searchHistory";
import { EMPTY_ADVANCED_FILTERS } from "@/features/recipes/types";

import { createFakeSupabase, fakeSession } from "./helpers/fakeSupabase";

const ENV = {
  url: "https://bdhphjwhagygbwtfhhxn.supabase.co",
  key: "sb_publishable_test",
};

function makeRecipe(n: number, over: Record<string, unknown> = {}) {
  return {
    id: `id-${n}`,
    slug: `${String(n).padStart(3, "0")}-mon-${n}`,
    name: `Món ${n}`,
    description: null,
    category_slug: "mon_chinh",
    category_name: "Món chính",
    difficulty: "easy",
    default_servings: 4,
    prep_time_minutes: 10,
    cook_time_minutes: 20,
    cover_image_path: `${String(n).padStart(3, "0")}-mon-${n}/cover.webp`,
    avg_score: null,
    rating_count: null,
    has_video: false,
    matched_count: null,
    required_count: null,
    missing_count: null,
    ...over,
  };
}

function setup(
  rows: Record<string, unknown>[],
  opts: { signedIn?: boolean } = {},
) {
  const fake = createFakeSupabase(opts.signedIn ? fakeSession() : null);
  fake.catalog.categories = [
    { slug: "mon_chinh", name: "Món chính" },
    { slug: "canh", name: "Canh" },
  ];
  fake.catalog.ingredients = [
    {
      id: "ing-pork",
      name: "Thịt lợn",
      slug: "thit-lon",
      aliases: ["thịt heo"],
      common_units: ["g"],
    },
    {
      id: "ing-shrimp",
      name: "Tôm",
      slug: "tom",
      aliases: [],
      common_units: ["g"],
    },
  ];
  fake.catalog.recipes = rows;
  render(<App rawEnv={ENV} createClient={() => fake.client} />);
  return fake;
}

describe("searchRecipesAdvanced API", () => {
  it("maps rating, video, and pantry fields while keeping unknown values null", async () => {
    const fake = createFakeSupabase();
    fake.catalog.recipes = [
      makeRecipe(1, { avg_score: "4.5", rating_count: 12, has_video: true }),
      makeRecipe(2),
    ];
    const res = await searchRecipesAdvanced(fake.client, EMPTY_ADVANCED_FILTERS);
    expect(res.total).toBe(2);
    expect(res.items[0]).toMatchObject({
      avgScore: 4.5,
      ratingCount: 12,
      hasVideo: true,
      matchedCount: null,
    });
    expect(res.items[1]).toMatchObject({
      avgScore: null,
      ratingCount: null,
      hasVideo: false,
    });
  });

  it("sends mapped filter arguments to search_recipes_advanced RPC", async () => {
    const fake = createFakeSupabase(fakeSession());
    await searchRecipesAdvanced(fake.client, {
      ...EMPTY_ADVANCED_FILTERS,
      query: " canh ",
      categorySlugs: ["canh", "mon_chinh"],
      difficulties: ["easy", "medium"],
      timeRange: "under_30",
      servingsRange: "3_4",
      includeIngredients: [{ id: "ing-1", name: "Cà chua" }],
      excludeIngredients: [{ id: "ing-2", name: "Tôm" }],
      minRating: 4.0,
      hasVideo: true,
      pantryMode: "full_only",
      sortBy: "fastest",
    });

    expect(fake.rpc).toHaveBeenCalledWith("search_recipes_advanced", {
      p_query: "canh",
      p_category_slugs: ["canh", "mon_chinh"],
      p_difficulties: ["easy", "medium"],
      p_min_total_minutes: null,
      p_max_total_minutes: 30,
      p_min_servings: 3,
      p_max_servings: 4,
      p_include_ingredient_ids: ["ing-1"],
      p_exclude_ingredient_ids: ["ing-2"],
      p_min_rating: 4.0,
      p_has_video: true,
      p_pantry_mode: "full_only",
      p_sort_by: "fastest",
      p_limit: 20,
      p_offset: 0,
    });
  });
});

describe("searchHistory", () => {
  beforeEach(async () => {
    await clearSearchHistory();
  });

  it("adds, deduplicates without accents, removes, and clears recent terms", async () => {
    await addSearchHistory("Thịt kho");
    await addSearchHistory("Canh chua");
    await addSearchHistory("thit kho");
    expect(await loadSearchHistory()).toEqual(["thit kho", "Canh chua"]);
    await removeSearchHistory("Canh chua");
    expect(await loadSearchHistory()).toEqual(["thit kho"]);
    await clearSearchHistory();
    expect(await loadSearchHistory()).toEqual([]);
  });
});

describe("SearchScreen and SearchFilterModal", () => {
  beforeEach(async () => {
    await clearSearchHistory();
  });

  it("shows suggested recipes on open and renders rating & video badges on RecipeCard", async () => {
    setup([
      makeRecipe(1, {
        name: "Thịt kho tàu",
        avg_score: 4.8,
        rating_count: 15,
        has_video: true,
      }),
      makeRecipe(2, { name: "Đậu sốt cà" }),
    ]);

    fireEvent.press(await screen.findByTestId("home-search-trigger"));
    expect(await screen.findByText("Món ăn gợi ý")).toBeTruthy();
    expect(await screen.findByText("Thịt kho tàu")).toBeTruthy();
    expect(screen.getByTestId("recipe-card-rating")).toHaveTextContent(
      "4.8 (15)",
    );
    expect(screen.getByTestId("recipe-card-video")).toHaveTextContent("Video");
  });

  it("shows live suggestions while typing and saves submitted query to history", async () => {
    jest.useFakeTimers();
    try {
      setup([
        makeRecipe(1, { name: "Thịt lợn kho tiêu" }),
        makeRecipe(2, { name: "Canh chua tôm" }),
      ]);

      fireEvent.press(await screen.findByTestId("home-search-trigger"));
      const input = await screen.findByTestId("search-screen-input");
      fireEvent.changeText(input, "thit");

      await act(async () => {
        jest.advanceTimersByTime(350);
      });

      expect(await screen.findByTestId("search-suggestions")).toBeTruthy();
      fireEvent.press(screen.getByLabelText("Chọn gợi ý Thịt lợn kho tiêu"));

      await act(async () => {
        jest.advanceTimersByTime(350);
      });

      await waitFor(() => expect(screen.queryByText("Canh chua tôm")).not.toBeOnTheScreen());
      expect(screen.getByText("Thịt lợn kho tiêu")).toBeTruthy();

      // Clear query -> recent search chip appears
      fireEvent.press(screen.getByLabelText("Xóa từ khóa"));
      expect(await screen.findByText("Tìm kiếm gần đây")).toBeTruthy();
      expect(
        screen.getByLabelText("Tìm lại Thịt lợn kho tiêu"),
      ).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it("applies multi-criteria filters from SearchFilterModal and lets user remove active tags", async () => {
    setup([
      makeRecipe(1, {
        name: "Thịt kho nhanh",
        category_slug: "mon_chinh",
        difficulty: "easy",
        prep_time_minutes: 10,
        cook_time_minutes: 15,
        avg_score: 4.6,
        rating_count: 8,
        has_video: true,
        ingredient_ids: ["ing-pork"],
      }),
      makeRecipe(2, {
        name: "Tôm rang",
        category_slug: "mon_chinh",
        difficulty: "hard",
        prep_time_minutes: 20,
        cook_time_minutes: 50,
        avg_score: 3.5,
        rating_count: 2,
        has_video: false,
        ingredient_ids: ["ing-shrimp"],
      }),
    ]);

    fireEvent.press(await screen.findByTestId("home-search-trigger"));
    fireEvent.press(await screen.findByTestId("open-filter-btn"));
    expect(await screen.findByTestId("search-filter-modal")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("Dễ"));
    fireEvent.press(screen.getByLabelText("≤ 30 phút"));
    fireEvent.press(screen.getByLabelText("Có video hướng dẫn"));

    // Include ingredient Thịt lợn & Exclude ingredient Tôm
    fireEvent.changeText(screen.getByTestId("include-ing-input"), "heo");
    fireEvent.press(await screen.findByTestId("include-ing-option-thit-lon"));
    fireEvent.changeText(screen.getByTestId("exclude-ing-input"), "tom");
    fireEvent.press(await screen.findByTestId("exclude-ing-option-tom"));

    fireEvent.press(screen.getByTestId("filter-apply-btn"));

    await waitFor(() =>
      expect(screen.getByTestId("filter-count-badge")).toHaveTextContent("5"),
    );
    expect(screen.getByText("Thịt kho nhanh")).toBeTruthy();
    expect(screen.queryByText("Tôm rang")).toBeNull();

    // Remove one tag directly from SearchScreen
    fireEvent.press(screen.getByLabelText("Bỏ lọc Có video"));
    await waitFor(() =>
      expect(screen.getByTestId("filter-count-badge")).toHaveTextContent("4"),
    );
  });
});
