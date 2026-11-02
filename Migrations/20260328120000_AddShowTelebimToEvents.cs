using Eventer.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Eventer.Migrations
{
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20260328120000_AddShowTelebimToEvents")]
    public partial class AddShowTelebimToEvents : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ShowTelebim",
                table: "Events",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "TelebimVideoUrl",
                table: "Events",
                type: "TEXT",
                nullable: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "TelebimVideoUrl", table: "Events");
            migrationBuilder.DropColumn(name: "ShowTelebim", table: "Events");
        }
    }
}
