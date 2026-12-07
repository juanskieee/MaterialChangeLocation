using BarcodeScannerLocationSystem.Models;
using System;
using System.Collections.Generic;
using System.Configuration;
using System.Data;
using System.Data.SqlClient;
using System.Web.Mvc;

namespace BarcodeScannerLocationSystem.Controllers
{
    public class ScannerController : Controller
    {
        private readonly string _conn =
            ConfigurationManager
            .ConnectionStrings["ScannerDbContext"]
            .ConnectionString;

        public ActionResult Index()
        {
            ViewBag.Locations = GetLocations();

            return View();
        }

        private List<Location> GetLocations()
        {
            var list = new List<Location>();

            using (SqlConnection con = new SqlConnection(_conn))
            {
                con.Open();

                SqlCommand cmd = new SqlCommand(
                    @"SELECT id, name
                      FROM material.locations
                      ORDER BY name",
                    con);

                SqlDataReader dr = cmd.ExecuteReader();

                while (dr.Read())
                {
                    list.Add(new Location
                    {
                        Id = Convert.ToInt32(dr["id"]),
                        Name = dr["name"].ToString()
                    });
                }
            }

            return list;
        }

        [HttpPost]
        public JsonResult SaveScan(LocationUpdate[] updates)
        {
            if (updates == null || updates.Length == 0 ||
                Array.Exists(updates, item => item == null ||
                    string.IsNullOrWhiteSpace(item.Barcode) || string.IsNullOrWhiteSpace(item.Location)))
            {
                return Json(new { success = false, message = "Add at least one barcode and select a location for each material." });
            }

            if (Array.Exists(updates, item => item.Barcode.Trim().Length > 30 || item.Location.Trim().Length > 30))
            {
                return Json(new { success = false, message = "Barcodes and locations must be 30 characters or fewer." });
            }

            try
            {
                using (var con = new SqlConnection(_conn))
                {
                    con.Open();
                    using (var transaction = con.BeginTransaction())
                    using (var cmd = new SqlCommand("material.change_location", con, transaction))
                    {
                        cmd.CommandType = CommandType.StoredProcedure;
                        var locationParameter = cmd.Parameters.Add("@location", SqlDbType.VarChar, 30);
                        var barcodeParameter = cmd.Parameters.Add("@barcode", SqlDbType.VarChar, 30);

                        foreach (var update in updates)
                        {
                            barcodeParameter.Value = update.Barcode.Trim();
                            locationParameter.Value = update.Location.Trim();
                            using (var reader = cmd.ExecuteReader())
                            {
                                if (reader.Read())
                                {
                                    return Json(new
                                    {
                                        success = false,
                                        message = Convert.ToString(reader["Is_Error"]) + ". " +
                                                  Convert.ToString(reader["Handling"])
                                    });
                                }
                            }
                        }

                        transaction.Commit();
                    }
                }

                return Json(new { success = true, count = updates.Length });
            }
            catch (SqlException)
            {
                return Json(new { success = false, message = "Locations could not be updated. Please try again." });
            }
        }
    }
}
