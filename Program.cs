using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Eventer.Data;
using Eventer;
using Microsoft.AspNetCore.Identity.UI.Services;
using Eventer.Services;
using System.Globalization;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") 
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlite(connectionString));

builder.Services.AddDatabaseDeveloperPageExceptionFilter();

builder.Services.AddDefaultIdentity<IdentityUser>(options => 
    {
        options.SignIn.RequireConfirmedAccount = true; 
    })
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddErrorDescriber<PolishIdentityErrorDescriber>();

builder.Services.AddTransient<IEmailSender, EmailSender>();

builder.Services.AddControllersWithViews();

var app = builder.Build();

/* Zastosuj oczekujące migracje SQLite (np. nowe kolumny w Events). */
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    db.Database.Migrate();
    EnsureFohScrimColumnRemoved(db);
    EnsureShowStageMannequinsColumnIfMissing(db);
    EnsureAlustageRoofColumnsIfMissing(db);
    EnsureSobelFestivalColumnsIfMissing(db);
}

var cultureInfo = new CultureInfo("en-US");
cultureInfo.DateTimeFormat = new CultureInfo("pl-PL").DateTimeFormat;

CultureInfo.DefaultThreadCurrentCulture = cultureInfo;
CultureInfo.DefaultThreadCurrentUICulture = cultureInfo;

if (app.Environment.IsDevelopment())
{
    app.UseMigrationsEndPoint();
}
else
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        // ES modules: main.js ma ?v= w widoku, ale importy względne (LayherRoof.js itd.) bez query —
        // bez tego nagłówka zmiany w 3D często „nie widać” (stary cache), także poza Development.
        if (ctx.Context.Request.Path.Value?.StartsWith("/js/3d/", StringComparison.OrdinalIgnoreCase) ?? false)
        {
            ctx.Context.Response.Headers.Append("Cache-Control", "no-cache, no-store, must-revalidate");
            ctx.Context.Response.Headers.Append("Pragma", "no-cache");
        }
    }
});

app.UseRouting();

app.UseAuthorization();

app.MapStaticAssets();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();

app.MapRazorPages()
   .WithStaticAssets();

app.Run();

/// <summary>
/// Kolumna FohScrim została usunięta z modelu; stare bazy mają NOT NULL bez wartości przy INSERT.
/// <see cref="DatabaseFacade.Migrate"/> pomija migrację bez atrybutu [Migration] — naprawiamy schemat ręcznie.
/// </summary>
static void EnsureFohScrimColumnRemoved(ApplicationDbContext db)
{
    if (db.Database.ProviderName is not string pn ||
        !pn.Contains("Sqlite", StringComparison.OrdinalIgnoreCase))
    {
        return;
    }

    const string migrationId = "20260418134700_RemoveFohScrimFromEvents";

    db.Database.OpenConnection();
    try
    {
        var conn = db.Database.GetDbConnection();

        using (var check = conn.CreateCommand())
        {
            check.CommandText =
                "SELECT COUNT(1) FROM pragma_table_info('Events') WHERE name = 'FohScrim';";
            var cnt = Convert.ToInt64(check.ExecuteScalar() ?? 0L);
            if (cnt == 0)
            {
                return;
            }
        }

        using (var drop = conn.CreateCommand())
        {
            drop.CommandText = "ALTER TABLE Events DROP COLUMN FohScrim;";
            drop.ExecuteNonQuery();
        }

        var productVersion = "10.0.0";
        using (var ver = conn.CreateCommand())
        {
            ver.CommandText =
                "SELECT ProductVersion FROM __EFMigrationsHistory ORDER BY rowid DESC LIMIT 1;";
            var scalar = ver.ExecuteScalar();
            if (scalar is string s && !string.IsNullOrWhiteSpace(s))
            {
                productVersion = s.Trim();
            }
        }

        using (var hist = conn.CreateCommand())
        {
            hist.CommandText =
                "INSERT OR IGNORE INTO __EFMigrationsHistory (MigrationId, ProductVersion) VALUES (@mid, @pv);";
            var pMid = hist.CreateParameter();
            pMid.ParameterName = "@mid";
            pMid.Value = migrationId;
            var pPv = hist.CreateParameter();
            pPv.ParameterName = "@pv";
            pPv.Value = productVersion;
            hist.Parameters.Add(pMid);
            hist.Parameters.Add(pPv);
            hist.ExecuteNonQuery();
        }
    }
    finally
    {
        db.Database.CloseConnection();
    }
}

/// <summary>
/// Gdy model ma ShowStageMannequins, a plik SQLite został zbudowany bez nowej migracji w assembly,
/// <see cref="DatabaseFacade.Migrate"/> nie doda kolumny — uzupełniamy schemę i wpis historii EF (idempotentnie).
/// </summary>
static void EnsureShowStageMannequinsColumnIfMissing(ApplicationDbContext db)
{
    if (db.Database.ProviderName is not string pn ||
        !pn.Contains("Sqlite", StringComparison.OrdinalIgnoreCase))
    {
        return;
    }

    const string migrationId = "20260328231000_AddShowStageMannequinsToEvents";

    db.Database.OpenConnection();
    try
    {
        var conn = db.Database.GetDbConnection();

        using (var check = conn.CreateCommand())
        {
            check.CommandText =
                "SELECT COUNT(1) FROM pragma_table_info('Events') WHERE name = 'ShowStageMannequins';";
            var cnt = Convert.ToInt64(check.ExecuteScalar() ?? 0L);
            if (cnt > 0)
            {
                return;
            }
        }

        using (var alter = conn.CreateCommand())
        {
            alter.CommandText =
                "ALTER TABLE Events ADD COLUMN ShowStageMannequins INTEGER NOT NULL DEFAULT 0;";
            alter.ExecuteNonQuery();
        }

        var productVersion = "10.0.0";
        using (var ver = conn.CreateCommand())
        {
            ver.CommandText =
                "SELECT ProductVersion FROM __EFMigrationsHistory ORDER BY rowid DESC LIMIT 1;";
            var scalar = ver.ExecuteScalar();
            if (scalar is string s && !string.IsNullOrWhiteSpace(s))
            {
                productVersion = s.Trim();
            }
        }

        using (var hist = conn.CreateCommand())
        {
            hist.CommandText =
                "INSERT OR IGNORE INTO __EFMigrationsHistory (MigrationId, ProductVersion) VALUES (@mid, @pv);";
            var pMid = hist.CreateParameter();
            pMid.ParameterName = "@mid";
            pMid.Value = migrationId;
            var pPv = hist.CreateParameter();
            pPv.ParameterName = "@pv";
            pPv.Value = productVersion;
            hist.Parameters.Add(pMid);
            hist.Parameters.Add(pPv);
            hist.ExecuteNonQuery();
        }
    }
    finally
    {
        db.Database.CloseConnection();
    }
}

/// <summary>Uzupełnia kolumny dachu Alustage, gdy migracja nie została zastosowana przez EF.</summary>
static void EnsureAlustageRoofColumnsIfMissing(ApplicationDbContext db)
{
    if (db.Database.ProviderName is not string pn ||
        !pn.Contains("Sqlite", StringComparison.OrdinalIgnoreCase))
    {
        return;
    }

    const string migrationId = "20260516120000_AddAlustageRoofFieldsToEvents";

    db.Database.OpenConnection();
    try
    {
        var conn = db.Database.GetDbConnection();

        using (var check = conn.CreateCommand())
        {
            check.CommandText =
                "SELECT COUNT(1) FROM pragma_table_info('Events') WHERE name = 'AlustageEnvelopeWidth';";
            var cnt = Convert.ToInt64(check.ExecuteScalar() ?? 0L);
            if (cnt > 0)
            {
                return;
            }
        }

        using (var alter = conn.CreateCommand())
        {
            alter.CommandText = @"
ALTER TABLE Events ADD COLUMN AlustageVariant TEXT;
ALTER TABLE Events ADD COLUMN AlustageSuspensionMode TEXT;
ALTER TABLE Events ADD COLUMN AlustageEnvelopeWidth REAL NOT NULL DEFAULT 12.7;
ALTER TABLE Events ADD COLUMN AlustageScrim INTEGER NOT NULL DEFAULT 0;";
            alter.ExecuteNonQuery();
        }

        var productVersion = "10.0.0";
        using (var ver = conn.CreateCommand())
        {
            ver.CommandText =
                "SELECT ProductVersion FROM __EFMigrationsHistory ORDER BY rowid DESC LIMIT 1;";
            var scalar = ver.ExecuteScalar();
            if (scalar is string s && !string.IsNullOrWhiteSpace(s))
            {
                productVersion = s.Trim();
            }
        }

        using (var hist = conn.CreateCommand())
        {
            hist.CommandText =
                "INSERT OR IGNORE INTO __EFMigrationsHistory (MigrationId, ProductVersion) VALUES (@mid, @pv);";
            var pMid = hist.CreateParameter();
            pMid.ParameterName = "@mid";
            pMid.Value = migrationId;
            var pPv = hist.CreateParameter();
            pPv.ParameterName = "@pv";
            pPv.Value = productVersion;
            hist.Parameters.Add(pMid);
            hist.Parameters.Add(pPv);
            hist.ExecuteNonQuery();
        }
    }
    finally
    {
        db.Database.CloseConnection();
    }
}

/// <summary>Uzupełnia kolumny sceny festiwalowej Sobel, gdy migracja nie została zastosowana przez EF.</summary>
static void EnsureSobelFestivalColumnsIfMissing(ApplicationDbContext db)
{
    if (db.Database.ProviderName is not string pn ||
        !pn.Contains("Sqlite", StringComparison.OrdinalIgnoreCase))
    {
        return;
    }

    const string migrationId = "20260605120000_AddSobelFestivalFieldsToEvents";

    db.Database.OpenConnection();
    try
    {
        var conn = db.Database.GetDbConnection();

        using (var check = conn.CreateCommand())
        {
            check.CommandText =
                "SELECT COUNT(1) FROM pragma_table_info('Events') WHERE name = 'SobelShowFloor';";
            var cnt = Convert.ToInt64(check.ExecuteScalar() ?? 0L);
            if (cnt > 0)
            {
                return;
            }
        }

        using (var alter = conn.CreateCommand())
        {
            alter.CommandText = @"
ALTER TABLE Events ADD COLUMN SobelShowFloor INTEGER NOT NULL DEFAULT 1;
ALTER TABLE Events ADD COLUMN SobelShowScaffold INTEGER NOT NULL DEFAULT 1;
ALTER TABLE Events ADD COLUMN SobelShowRoof INTEGER NOT NULL DEFAULT 1;
ALTER TABLE Events ADD COLUMN SobelShowBridge INTEGER NOT NULL DEFAULT 1;
ALTER TABLE Events ADD COLUMN SobelShowMauzers INTEGER NOT NULL DEFAULT 0;
ALTER TABLE Events ADD COLUMN SobelShowTelebim INTEGER NOT NULL DEFAULT 0;
ALTER TABLE Events ADD COLUMN SobelShowPa INTEGER NOT NULL DEFAULT 0;";
            alter.ExecuteNonQuery();
        }

        var productVersion = "10.0.0";
        using (var ver = conn.CreateCommand())
        {
            ver.CommandText =
                "SELECT ProductVersion FROM __EFMigrationsHistory ORDER BY rowid DESC LIMIT 1;";
            var scalar = ver.ExecuteScalar();
            if (scalar is string s && !string.IsNullOrWhiteSpace(s))
            {
                productVersion = s.Trim();
            }
        }

        using (var hist = conn.CreateCommand())
        {
            hist.CommandText =
                "INSERT OR IGNORE INTO __EFMigrationsHistory (MigrationId, ProductVersion) VALUES (@mid, @pv);";
            var pMid = hist.CreateParameter();
            pMid.ParameterName = "@mid";
            pMid.Value = migrationId;
            var pPv = hist.CreateParameter();
            pPv.ParameterName = "@pv";
            pPv.Value = productVersion;
            hist.Parameters.Add(pMid);
            hist.Parameters.Add(pPv);
            hist.ExecuteNonQuery();
        }
    }
    finally
    {
        db.Database.CloseConnection();
    }
}